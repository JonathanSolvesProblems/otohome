// Shared by the generated C8 and C9 scenarios: the two control-set scenarios
// that are about what the Lens shows and what a pinch does, not about the hold
// rule's numbers.
//
// The buttons are pressed through LEAF's own interactor, which goes through the
// SIK interaction manager, the Interactable on the button and the UI Kit's state
// machine, the same path a far-field pinch takes on the glasses and a click
// takes in Interactive Preview. Nothing here calls a handler behind the button's
// back.
//
// Everything before the head is the real flow: the memory is cleared and the
// clinician setup is written, then the safety screens, the lying-flat question
// and the calibration run as they do for a person. Only the head is planted.

import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { Cards } from "../Cards";
import { Flow } from "../Flow";
import { Session } from "../Session";
import { LINE_GUIDE } from "../Logic/Words";
import { lastSession } from "../Logic/Memory";
import { GuideScenarioRun, UiScenarioRun } from "./OtohomeControlSet";

const LEAD_IN_MS = 1200;
const SETTLE_MS = 400;
const POLL_MS = 100;
/** How long a pinch waits for the button it was given to become live. */
const READY_WAIT_S = 2;

/** The day a scenario pretends it is, so a cleared memory is a first session. */
const SCENARIO_DAY = 1000;

/** The first leg runs fast: C9 asserts nothing about its timings. */
const FIRST_LEG_SPEED = 10;
/**
 * The replay's clock stops at the end of its planted path, and the last ring
 * still has to close and fade after the final hold completes. Without this the
 * clock freezes mid-close and the session never reports itself over.
 */
const CLOSING_TAIL_S = 4;
/**
 * The second leg runs slowly enough that a poll every 100 ms lands inside the
 * few seconds the head takes to travel from step 2's ring to step 3's, which is
 * where the extra guide is on screen.
 */
const SECOND_LEG_SPEED = 3;
const SECOND_LEG_END_S = 50;

export function findFlow(): Flow {
  const o = findSceneObjectByName("Otohome");
  if (!o) {
    throw new Error("no scene object named Otohome");
  }
  const flow = o.getComponent(Flow.getTypeName()) as Flow;
  if (!flow) {
    throw new Error("the Otohome object carries no Flow component");
  }
  return flow;
}

export class Report {
  readonly problems: string[] = [];
  constructor(private tag: string) {}

  check(ok: boolean, text: string): void {
    print(this.tag + " " + text + (ok ? "  ok" : "  FAILED"));
    if (!ok) {
      this.problems.push(text);
    }
  }

  is(got: string, want: string, what: string): void {
    this.check(got === want, what + " = " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }

  finish(): void {
    for (let i = 0; i < this.problems.length; i += 1) {
      print(this.tag + " PROBLEM " + (i + 1) + ": " + this.problems[i]);
    }
    print(this.tag + " " + this.problems.length + " problems");
    expect(this.problems.length).toBe(0);
  }
}

/** The day a capture or a scenario pretends it is. */
export { SCENARIO_DAY };

/**
 * Pinch a button by its label, through SIK. `on` is the set of cards it belongs
 * to: the flow's own by default, or the Stop control's beside the ring.
 */
export async function pinch(
  flow: Flow,
  label: string,
  report: Report,
  on?: Cards,
): Promise<boolean> {
  const cards = on === undefined ? flow.cardsNow : on;
  // The UI Kit makes a button's Interactable in its own initialize, which runs
  // a frame after the card is enabled, so a card that has only just gone up has
  // a labelled button with nothing behind it yet. The card also ignores a
  // press made in its first moments, so this waits as a person waits: until
  // the card has been up long enough to read.
  let interactable = cards.interactableFor(label);
  const until = getTime() + READY_WAIT_S;
  while ((interactable === null || !cards.settled) && getTime() < until) {
    await sleep(POLL_MS);
    interactable = cards.interactableFor(label);
  }
  if (interactable === null) {
    report.check(false, 'no button labelled "' + label + '" on card ' + cards.shownId);
    return false;
  }
  const interactor = new DefaultLeafInteractor("OtohomeLeafInteractor");
  await interactor.trigger(interactable);
  await sleep(SETTLE_MS);
  return true;
}

/**
 * Pinch a button without waiting for the card to settle, which is the whole
 * point of the double-pinch scenario: a second pinch landing in the few frames
 * a press waits must not answer the card that comes next.
 */
export async function pinchAtOnce(label: string, cards: Cards): Promise<boolean> {
  const interactable = cards.interactableFor(label);
  if (interactable === null) {
    return false;
  }
  const interactor = new DefaultLeafInteractor("OtohomeLeafInteractor");
  await interactor.trigger(interactable);
  return true;
}

// ---------------------------------------------------------------- C8

/** clinical-spec.md 2.1, as visual-spec.md 9 words it for the emergency card. */
const EMERGENCY_TITLE = "Stop here";
const EMERGENCY_ACTION = "Call 911 or your local emergency number now.";
const EMERGENCY_BODY =
  "These signs do not fit positional vertigo. Do not do the exercise today.";

/**
 * The safety stop: "Yes, one of these" on the emergency screen stops the
 * session with the urgent-care message, and no ring appears. The card says
 * "Do not do the exercise today", so closing it is not a way back in: for the
 * rest of that day a new start shows the same card again.
 */
export async function runSafetyStopScenario(spec: UiScenarioRun): Promise<void> {
  const tag = "[otohome-leaf] " + spec.id + " " + spec.mode;
  const report = new Report(tag);
  print(tag + ": " + spec.title);
  print(tag + " expects: " + spec.expects);

  const flow = findFlow();
  const session = flow.sessionNow;
  await sleep(LEAD_IN_MS);
  flow.restartForScenario(spec.side, 3, SCENARIO_DAY);
  await sleep(SETTLE_MS);

  report.is(flow.cardsNow.shownId, "safety-1", "the card up before anything is pressed");
  const labels = flow.cardsNow.buttonLabels;
  report.check(
    labels.length === 2 && labels[0] === "None of these" && labels[1] === "Yes, one of these",
    "the two equal-weight answers are up: " + JSON.stringify(labels),
  );
  report.check(!session.ringVisible(), "no ring before the safety screens are answered");

  if (await pinch(flow, "Yes, one of these", report)) {
    report.is(flow.cardsNow.shownId, "stop-emergency", "the card after Yes");
    report.is(flow.stageNow, "stopped-safety", "the stage after Yes");
    report.check(!session.isRunning(), "the session is not running");
    report.check(!session.ringVisible(), "no ring appears");
    report.check(
      session.shownStep() === 0 || !session.isRunning(),
      "step 1 never began",
    );
    report.check(
      flow.cardsNow.buttonLabels.length === 1 && flow.cardsNow.buttonLabels[0] === "Close",
      "the stop card carries one button, Close",
    );

    // What the card says, word for word, because the words are the whole of
    // what this screen does for the person.
    const card = flow.cardsNow.shownText;
    report.check(card !== null, "the card has words to read");
    if (card !== null) {
      report.is(card.title, EMERGENCY_TITLE, "its title");
      report.is(card.action, EMERGENCY_ACTION, "its one thing to do, from clinical-spec.md 2.1");
      report.is(card.body, EMERGENCY_BODY, "its body");
      report.check(card.framed, "it is framed, and it is the only card that is");
    }

    // "Do not do the exercise today" has to outlast the card.
    if (await pinch(flow, "Close", report)) {
      report.is(flow.cardsNow.shownId, "", "Close leaves nothing up");
      flow.begin();
      await sleep(SETTLE_MS);
      report.is(
        flow.cardsNow.shownId,
        "stop-emergency",
        "a new start the same day shows the stop card again, not the safety screens",
      );
      report.check(!session.ringVisible(), "and still no ring");
    }
  }

  report.finish();
}

// ---------------------------------------------------------------- C9

/**
 * The next session. Session 1 is the planted path the control set names (C5,
 * which drifts 30 degrees at step 3). Then "Skip ahead" is pressed for real,
 * session 2 opens on the safety screens, and once they are answered and the bed
 * frame is set, step 3 carries the extra guide of hold rule 8.
 */
export async function runNextSessionScenario(spec: GuideScenarioRun): Promise<void> {
  const tag = "[otohome-leaf] " + spec.id + " " + spec.mode;
  const report = new Report(tag);
  print(tag + ": " + spec.title);
  print(
    tag +
      " after=" +
      spec.after +
      " expects guide=" +
      (spec.guideStep === 0 ? "none" : "step " + spec.guideStep + " at " + spec.guideDeg + " deg"),
  );

  const flow = findFlow();
  const session = flow.sessionNow;
  await sleep(LEAD_IN_MS);
  flow.restartForScenario(spec.side, 3, SCENARIO_DAY);
  await sleep(SETTLE_MS);

  // ---- session 1: the planted path, through the real flow
  const firstLegEndS = spec.endS + CLOSING_TAIL_S;
  flow.useReplayForNextSession(spec.keyframes, FIRST_LEG_SPEED, firstLegEndS, spec.headAware);
  if (!(await answerTheScreens(flow, report, "session 1"))) {
    report.finish();
    return;
  }
  const firstLegMs = (firstLegEndS / FIRST_LEG_SPEED) * 1000 + 15000;
  await waitFor(() => flow.stageNow === "record", firstLegMs);
  report.is(flow.stageNow, "record", "the stage once session 1 is over");

  const kept = lastSession(flow.storeNow.current);
  report.check(kept !== null, "session 1 was recorded");
  if (kept !== null) {
    // The guide kept in the memory is HoldRule's own nextSessionGuide, the
    // same call the session's log line prints, so the two cannot disagree.
    report.check(
      kept.guideStep === spec.guideStep,
      "the recorded guide step = " + kept.guideStep + ", expected " + spec.guideStep,
    );
    report.check(
      spec.guideStep === 0 || Math.abs(kept.guideDeg - spec.guideDeg) <= 1,
      "the recorded guide = " + kept.guideDeg + " deg, expected " + spec.guideDeg + " within 1",
    );
  }

  // ---- "Skip ahead to 2:00 p.m.", pressed the way a person presses it
  const skip = "Skip ahead to 2:00 p.m.";
  report.check(
    flow.cardsNow.buttonLabels.indexOf(skip) >= 0,
    "the record card carries " + JSON.stringify(skip) + ": " +
      JSON.stringify(flow.cardsNow.buttonLabels),
  );
  if (!(await pinch(flow, skip, report))) {
    report.finish();
    return;
  }
  report.is(flow.cardsNow.shownId, "safety-1", "session 2 opens on the safety check");

  // ---- session 2: the same path again, watched while step 3 begins
  flow.useReplayForNextSession(
    spec.keyframes,
    SECOND_LEG_SPEED,
    SECOND_LEG_END_S,
    spec.headAware,
  );
  if (!(await answerTheScreens(flow, report, "session 2"))) {
    report.finish();
    return;
  }
  await waitFor(() => session.isRunning(), 8000);

  const guide = session.guideNow();
  if (spec.guideStep === 0) {
    report.check(
      guide === null,
      "session 2 carries no guide, because nothing was measured: got " + JSON.stringify(guide),
    );
  } else {
    report.check(
      guide !== null && guide.step === spec.guideStep && guide.drift_deg === spec.guideDeg,
      "session 2 carries the guide " + JSON.stringify(guide) + ", expected step " +
        spec.guideStep + " at " + spec.guideDeg + " deg",
    );
  }

  // Poll the one line and the trail while the head travels to step 3's ring.
  let sawGuideLine = false;
  let sawTrailWithGuide = false;
  let lineWhenOnTarget = "";
  const until = getTime() + SECOND_LEG_END_S / SECOND_LEG_SPEED + 12;
  while (getTime() < until && !session.isFrozen()) {
    if (session.shownStep() === spec.guideStep && session.getLine() === LINE_GUIDE) {
      sawGuideLine = true;
      if (session.isTrailShown()) {
        sawTrailWithGuide = true;
      }
    }
    await sleep(POLL_MS);
  }
  await sleep(SETTLE_MS);
  lineWhenOnTarget = session.getLine();

  if (spec.guideStep === 0) {
    report.check(
      !sawGuideLine,
      "the guide line never showed, because nothing was measured",
    );
  } else {
    report.check(sawGuideLine, 'step ' + spec.guideStep + ' showed "' + LINE_GUIDE + '"');
    report.check(sawTrailWithGuide, "the trail of grains was on screen with the guide line");
    report.check(
      lineWhenOnTarget !== LINE_GUIDE,
      "the guide ended once the face was on the ring: the line now reads " +
        JSON.stringify(lineWhenOnTarget),
    );
  }

  report.finish();
}

/** Answer the two safety screens, and the lying-flat question when it is up. */
export async function answerTheScreens(
  flow: Flow,
  report: Report,
  which: string,
): Promise<boolean> {
  report.is(flow.cardsNow.shownId, "safety-1", which + ": the first safety screen is up");
  if (!(await pinch(flow, "None of these", report))) {
    return false;
  }
  report.is(flow.cardsNow.shownId, "safety-2", which + ": the second safety screen is up");
  if (!(await pinch(flow, "None of these", report))) {
    return false;
  }
  if (flow.cardsNow.shownId === "flat-question") {
    report.check(true, which + ": the lying-flat question is asked before the day's first session");
    if (!(await pinch(flow, "No", report))) {
      return false;
    }
  } else {
    report.check(
      which !== "session 1",
      which + ": the lying-flat question is not asked again today",
    );
  }
  // The head is still, so the bed frame is set about a second later.
  return await waitFor(() => flow.stageNow === "run", 8000);
}

async function waitFor(ready: () => boolean, withinMs: number): Promise<boolean> {
  const until = getTime() + withinMs / 1000;
  while (getTime() < until) {
    if (ready()) {
      return true;
    }
    await sleep(POLL_MS);
  }
  return ready();
}
