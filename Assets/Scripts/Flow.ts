// The whole of a session, in the order devpost/design-brief.md puts it:
//
//   the clinician setup, once (ear, sessions a day)
//   → from the second day, once a day: "A day without spinning". "No, not
//     once" ends the programme; "Yes, it has" goes on, by way of "A week of
//     sessions" from the eighth day
//   → the two safety screens, before every session
//   → the lying-flat question, before the day's first session
//   → calibration: "Look straight along the bed." and the bed frame
//   → the five holds, which Session.ts draws
//   → the record card, and "Skip ahead" into the next session
//
// A "Yes" on any safety screen stops the session with its own message and no
// ring appears, and the stop is remembered: an emergency or clinician "Yes"
// holds for the rest of that local day, and a lying-flat "Yes" until the
// clinician setup is done again (clinical-spec.md 2.1 and 2.3). Closing a stop
// card is not a way back into the session it stopped. Stop beside the ring
// ends the session and shows "Stopped."
//
// The programme has an end (clinical-spec.md 2.5). Once the person answers that
// a day has passed without spinning, every start shows "You can stop the
// sessions" and no ring, until the clinician setup is done again. A safety
// stop that is still standing is shown before any of that.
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
  ANSWER_CLEAR,
  ANSWER_CLOSE,
  ANSWER_DONE,
  ANSWER_NONE,
  ANSWER_OK,
  ANSWER_SKIP,
  ANSWER_SPINNING,
  ANSWER_START,
  ANSWER_YES,
  CALIBRATE_LINE,
  CardText,
  RecordRow,
  FLAT_QUESTION,
  HELD_SUBTITLE,
  SAY_CALIBRATE,
  SPOKEN_LINES,
  SAFETY_1,
  SAFETY_2,
  SETUP,
  SPIN_QUESTION,
  STOPPED,
  STOP_CLINICIAN,
  STOP_EMERGENCY,
  STOP_FLAT,
  STOP_LABEL,
  WEEK_CARD,
  dayAndMonth,
  driftRow,
  nextSessionRow,
  recordCard,
  sessionRow,
  sessionsEndCard,
  stopCardById,
} from "./Logic/Words";
import {
  OPENS_END,
  OPENS_SPIN,
  OPENS_WEEK,
  Store,
  dateOfDay,
  flatQuestionDue,
  followUpDay,
  lastSession,
  localDay,
  moreToday,
  nextSessionTime,
  opensAfterStops,
  programmeDay,
  recordDays,
  sessionsToday,
  stopHolding,
} from "./Logic/Memory";
import { heldCount } from "./Logic/RecordRing";

const STAGE_IDLE = "idle";
const STAGE_SETUP = "setup";
const STAGE_SPIN = "spin-question";
const STAGE_WEEK = "week";
const STAGE_ENDED = "ended";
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
 * The line is up this long before the second of stillness starts to count.
 * Without it the window can be over before the person has read the line, and
 * the frame is measured off a head that is still only because it has not
 * begun to move yet.
 */
const CALIBRATE_SETTLE_S = 1.5;

/**
 * And the face has to be within this of level. A head that is still is not
 * necessarily a head looking along the bed: lying back, or still reading, is
 * just as still, and the frame measured from it turns every target of the
 * session (clinical-spec.md 4.1, where +z is the face direction flattened to
 * horizontal).
 */
const CALIBRATE_LEVEL_DEG = 15;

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
  @allowUndefined
  @hint("The spoken lines' clips. Each audio asset is named by its line's id: see devpost/voice-lines.md")
  voiceClips!: AudioTrackAsset[];

  @input
  @hint("Run the flow as soon as the Lens does. Off leaves the Lens to a LEAF scenario")
  autoStart: boolean = true;

  private session!: Session;
  private cards!: Cards;
  private stopCards!: Cards;
  private sound!: Sound;
  private store!: Store;

  private stage = STAGE_IDLE;

  /**
   * The day the session being started belongs to, read at the start of every
   * session rather than once at awake: a Lens left running past midnight, and
   * one started again the next morning, both have to see the new day.
   */
  private day = 0;
  /** A scenario's own day, or -1 to read the clock. */
  private dayOverride = -1;
  /** Days "Skip ahead to tomorrow" has moved on, which only the editor has. */
  private dayShift = 0;

  private calibratePose: HeadPose | null = null;
  private calibrateFrom = 0;
  private stopControlUp = false;
  /** The rows the record card last showed, kept so a scenario can read them. */
  private lastRows: RecordRow[] = [];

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
      this.voiceClips ? this.voiceClips : [],
    );
    this.session.attach(this.sound, this.stopCards, () => this.afterStop());

    const system = global.persistentStorageSystem;
    this.store = new Store(system && system.store ? system.store : null);
    this.day = this.dayNow();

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
        " stop=" +
        (stopHolding(this.store.current, this.day) === ""
          ? "none"
          : stopHolding(this.store.current, this.day)) +
        " programme_day=" +
        programmeDay(this.store.current, this.day) +
        " ended=" +
        (this.store.current.ended ? "yes" : "no") +
        " where=" +
        (this.inEditor() ? "lens studio" : "glasses") +
        " sound=" +
        (this.sound.hasTick ? "tick" : "no tick") +
        "/" +
        (this.sound.hasChime ? "chime" : "no chime") +
        " speech=" +
        this.voiceReport(),
    );

    this.createEvent("OnStartEvent").bind(() => {
      if (this.autoStart) {
        this.begin();
      }
    });
    this.createEvent("UpdateEvent").bind(() => this.onUpdate());
  }

  /**
   * Which spoken lines have a clip, for the log. A clip is matched to its line
   * by name, so a clip whose name is no line's id would never be played: it is
   * named here, where a person adding the recordings will see it.
   */
  private voiceReport(): string {
    let have = 0;
    const missing: string[] = [];
    for (let i = 0; i < SPOKEN_LINES.length; i += 1) {
      if (this.sound.hasClip(SPOKEN_LINES[i].id)) {
        have += 1;
      } else {
        missing.push(SPOKEN_LINES[i].id);
      }
    }
    const names = this.sound.voiceClipNames;
    if (names.length === 0) {
      return "none (0 of " + SPOKEN_LINES.length + " lines have a clip)";
    }
    const strangers: string[] = [];
    for (let i = 0; i < names.length; i += 1) {
      let known = false;
      for (let k = 0; k < SPOKEN_LINES.length; k += 1) {
        if (SPOKEN_LINES[k].id === names[i]) {
          known = true;
        }
      }
      if (!known) {
        strangers.push(names[i]);
      }
    }
    return (
      have +
      " of " +
      SPOKEN_LINES.length +
      " lines have a clip" +
      (missing.length === 0 ? "" : ", missing " + missing.join(" ")) +
      (strangers.length === 0 ? "" : ", clips that are no line's: " + strangers.join(" "))
    );
  }

  /** The first thing a person sees: the setup once, then the safety screens. */
  begin(): void {
    if (!this.store.current.setupDone) {
      this.showSetup();
      return;
    }
    this.beginSession();
  }

  private showSetup(): void {
    this.go(STAGE_SETUP);
    this.session.showLine("");
    this.cards.showSetup(SETUP, this.store.current.ear, this.store.current.sessionsADay);
  }

  /**
   * Every session opens on the safety screens, three times a day, unless a
   * "Yes" already stopped the sessions: then it opens on that stop card again,
   * for the rest of the day it was answered on, or until the setup is done
   * again where the answer was the lying-flat one.
   *
   * With no stop standing, what comes before the safety screens is the
   * programme's end (Logic/Memory.ts, opensAfterStops): the end card of a
   * programme that has ended, the day-without-spinning question once a day
   * from the second day, and the week card once a day from the eighth.
   */
  beginSession(): void {
    this.day = this.dayNow();
    this.session.showLine("");
    const holding = stopHolding(this.store.current, this.day);
    if (holding !== "") {
      const card = stopCardById(holding);
      if (card !== null) {
        print("[otohome-flow] day " + this.day + ": " + holding + " is still standing");
        this.go(STAGE_STOPPED_SAFETY);
        this.cards.show(card);
        return;
      }
    }
    const opens = opensAfterStops(this.store.current, this.day);
    if (opens === OPENS_END) {
      print("[otohome-flow] day " + this.day + ": the programme has ended");
      this.showEnd();
      return;
    }
    if (opens === OPENS_SPIN) {
      print(
        "[otohome-flow] day " +
          this.day +
          " is day " +
          programmeDay(this.store.current, this.day) +
          " of the programme: the day-without-spinning question",
      );
      this.go(STAGE_SPIN);
      this.cards.show(SPIN_QUESTION);
      return;
    }
    if (opens === OPENS_WEEK) {
      print(
        "[otohome-flow] day " +
          this.day +
          " is day " +
          programmeDay(this.store.current, this.day) +
          " of the programme: a week of sessions",
      );
      this.go(STAGE_WEEK);
      this.cards.show(WEEK_CARD);
      return;
    }
    this.go(STAGE_SAFETY_1);
    this.cards.show(SAFETY_1);
  }

  /**
   * "You can stop the sessions", with the follow-up visit's date: one month
   * after the day of the first session, as a day and a month.
   */
  private showEnd(): void {
    const followUp = followUpDay(this.store.current);
    const date = followUp < 0 ? [0, 0, 0] : dateOfDay(followUp);
    this.go(STAGE_ENDED);
    this.cards.show(sessionsEndCard(followUp < 0 ? "" : dayAndMonth(date[2], date[1])));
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
    // A press belongs to the card it was made on. The two safety screens carry
    // the same two answers in the same two places, so a second pinch inside the
    // few frames a press waits would otherwise answer the next screen as well
    // as this one, and two quick pinches would reach a ring with the second
    // screen unread.
    if (p.cardKey !== this.cards.shownKey && p.cardKey !== this.stopCards.shownKey) {
      print("[otohome-flow] a press from " + p.cardKey + " arrived after that card went");
      return;
    }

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
      // Close does not bring the sessions back. What it opens is the
      // clinician's own screen, as Close on the lying-flat stop does, because
      // doing the setup again is what starts the programme again.
      if (p.answer === ANSWER_CLOSE) {
        this.showSetup();
      }
      return;
    }
    if (this.stage === STAGE_SAFETY_1) {
      if (p.answer === ANSWER_YES) {
        this.stopForToday(STOP_EMERGENCY);
      } else if (p.answer === ANSWER_NONE) {
        this.go(STAGE_SAFETY_2);
        this.cards.show(SAFETY_2);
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
      // The answer is written before anything is done with it, so a Yes cannot
      // be lost by closing its card (clinical-spec.md 2.3: "stop the Epley
      // program and contact the clinician").
      this.store.markFlatAsked(this.day);
      if (p.answer === ANSWER_YES) {
        this.store.stopUntilSetupDone(STOP_FLAT.id, this.day);
        this.showStop(STOP_FLAT);
      } else {
        this.startCalibration();
      }
      return;
    }
    if (this.stage === STAGE_STOPPED_SAFETY && p.answer === ANSWER_CLOSE) {
      this.closeStop();
      return;
    }
    if (this.stage === STAGE_RECORD) {
      if (p.answer === ANSWER_SKIP) {
        this.skipAhead();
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

  /** A "Yes" on a safety screen: the card, and the stop written down with it. */
  private stopForToday(card: CardText): void {
    this.store.stopForDay(card.id, this.day);
    this.showStop(card);
  }

  private showStop(card: CardText): void {
    this.go(STAGE_STOPPED_SAFETY);
    this.cards.show(card);
  }

  /**
   * Close on a stop card. The session does not come back: the stop is written
   * down, and the next start shows the same card again. The one thing Close
   * opens is the clinician's own screen, and only after a lying-flat "Yes",
   * because doing the setup again is what lifts that stop.
   */
  private closeStop(): void {
    if (this.store.current.stopUntilSetup) {
      this.showSetup();
      return;
    }
    this.go(STAGE_IDLE);
    this.cards.hide();
    this.session.showLine("");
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
      this.dayShift += 1;
    }
    this.beginSession();
  }

  // ------------------------------------------------------------ calibration

  /**
   * The person sits looking straight along the bed, and that moment sets the bed
   * frame: +y from the gravity-aligned up of device tracking, +z from the face
   * direction flattened to horizontal (clinical-spec.md 4.1). One line, and the
   * frame is set once the line has been up long enough to read, the head has
   * then been still for a second, and the face is level. Until all three hold
   * the same line stays up and nothing else is said: there is one thing to do.
   */
  private startCalibration(): void {
    this.go(STAGE_CALIBRATE);
    this.cards.hide();
    this.session.showLine(CALIBRATE_LINE);
    // Said as it appears, from straight ahead: there is no ring yet for it to
    // come from, and straight ahead is where the line asks the person to look.
    this.session.say(SAY_CALIBRATE, null);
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
      // The second of stillness is counted from the readings taken after the
      // line has been up a while, not from the moment it appeared.
      if (getTime() - this.calibrateFrom < CALIBRATE_SETTLE_S) {
        return;
      }
      this.calibratePose.sample();
      const still = this.calibratePose.stillFor(CALIBRATE_WINDOW_S, CALIBRATE_STILL_DEG);
      const level = this.calibratePose.levelOffDeg() <= CALIBRATE_LEVEL_DEG;
      if (still && level) {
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
    // Hold rule 8: the step that drifted most last session gets the extra
    // guide. The record kept HoldRule's own answer, so this is the same step
    // the last session's log line named.
    const previous = lastSession(memory);
    const guide =
      previous === null || previous.guideStep === 0
        ? null
        : { step: previous.guideStep, drift_deg: previous.guideDeg };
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
      driftRow(record.driftPosition, record.driftCount, record.driftDeg),
      nextSessionRow(nextTime),
    ];
    this.lastRows = rows;
    this.go(STAGE_RECORD);
    this.session.showLine("");
    this.cards.showRecord(
      recordCard(nextTime, this.inEditor()),
      recordDays(memory),
      memory.ear,
      heldCount(record),
      4,
      HELD_SUBTITLE,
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

  /** Today, with the days "Skip ahead to tomorrow" has moved on added. */
  private dayNow(): number {
    const base = this.dayOverride >= 0 ? this.dayOverride : localDay();
    return base + this.dayShift;
  }

  /**
   * True inside Lens Studio. "Skip ahead" stands in for the clock there, and
   * only there: on the glasses the next session comes when it comes. Read from
   * the running Lens rather than from a setting in the scene, so a build for
   * the glasses cannot carry the button by having been saved with a box
   * ticked.
   */
  private inEditor(): boolean {
    const info = global.deviceInfoSystem;
    return info !== undefined && info !== null && info.isEditor();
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

  /** The camera that stands in for the head, so a scenario can pose it. */
  get cameraObjectNow(): SceneObject {
    return this.cameraObject;
  }

  /** The rows the record card last showed, word for word. */
  get recordRowsNow(): readonly RecordRow[] {
    return this.lastRows;
  }

  /** The day the flow is counting now, for a scenario to read. */
  get dayNowForTest(): number {
    return this.day;
  }

  /** The day the flow counts as today, so a scenario can move it. */
  setDay(day: number): void {
    this.dayOverride = day;
    this.dayShift = 0;
    this.day = this.dayNow();
  }

  /** True inside Lens Studio, for a scenario to read. */
  get inEditorNow(): boolean {
    return this.inEditor();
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
    this.setDay(day);
    this.beginSession();
  }

  /**
   * The memory forgotten and nothing shown, so a scenario can start from the
   * clinician setup card the way a person opening the Lens for the first time
   * does.
   */
  forgetForScenario(day: number): void {
    this.session.stop();
    this.cards.hide();
    this.stopCards.hide();
    this.store.reset();
    this.setDay(day);
    this.go(STAGE_IDLE);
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
