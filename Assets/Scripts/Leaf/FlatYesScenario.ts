// The lying-flat question, asked before the day's first session. A "Yes" means
// the spinning may be coming from the horizontal canal, which the Epley does
// not treat: clinical-spec.md 2.3 says "stop the Epley program and contact the
// clinician", so this stop does not end with the day. Every later start shows
// the same card until the clinician setup is done again.
//
// Close is not the way to that setup. Close closes the card and the next start
// shows it again. The way on is the card's second button, "Set up again with
// my clinician", which opens the setup card with no ear and no count marked:
// there is no Start to press until both are chosen again, and only that Start
// lifts the stop. The lying-flat question is then asked again before the next
// session, even the same day.
//
// Every button is pressed through LEAF's own interactor, the same path a
// far-field pinch takes on the glasses.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";
import { Flow } from "../Flow";

const TITLE = "Not today";
const SETUP_AGAIN = "Set up again with my clinician";
const BODY =
  "Stop the sessions and contact your clinician. Spinning from turning the head while flat can " +
  "mean a different canal, which needs a different manoeuvre.";

@component
export class FlatYesScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] flat-yes both-modes";
    const report = new Report(tag);
    print(tag + ': "Yes" to the lying-flat question stops the program until setup is done again.');

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);

    if (!(await pinch(flow, "None of these", report))) {
      report.finish();
      return;
    }
    if (!(await pinch(flow, "None of these", report))) {
      report.finish();
      return;
    }
    report.is(
      flow.cardsNow.shownId,
      "flat-question",
      "the lying-flat question is asked before the day's first session",
    );
    if (!(await pinch(flow, "Yes", report))) {
      report.finish();
      return;
    }

    report.is(flow.cardsNow.shownId, "stop-flat", "the card after Yes");
    report.is(flow.stageNow, "stopped-safety", "the stage after Yes");
    const card = flow.cardsNow.shownText;
    report.check(card !== null, "the card has words to read");
    if (card !== null) {
      report.is(card.title, TITLE, "its title");
      report.is(card.body, BODY, "its body, from clinical-spec.md 2.3");
      report.check(card.framed, "it is framed, as the stop cards are");
    }
    report.check(!session.isRunning(), "the session is not running");
    report.check(!session.ringVisible(), "no ring appears");
    report.check(flow.storeNow.current.days.length === 0, "nothing was recorded");
    report.check(
      flow.storeNow.current.stopUntilSetup,
      "the answer was written down, not forgotten with the card",
    );
    report.is(
      JSON.stringify(flow.cardsNow.buttonLabels),
      JSON.stringify(["Close", SETUP_AGAIN]),
      "it carries Close and the way to the clinician's setup",
    );

    // Close closes the card and nothing else: it is not the way to the setup.
    if (!(await pinch(flow, "Close", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "", "Close leaves nothing up");
    report.is(flow.stageNow, "idle", "and the flow at rest");
    report.check(flow.storeNow.current.stopUntilSetup, "the stop stands after Close");
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "stop-flat", "a new start the same day shows it again");

    // And a month later, because this stop is not about today.
    flow.setDay(SCENARIO_DAY + 30);
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "stop-flat", "and a month later, it is still up");
    report.check(!session.ringVisible(), "no ring, a month of starts later");

    // The one way on is the second button, and the setup done again on purpose.
    if (!(await setupAgain(flow, report, "Left", "2"))) {
      report.finish();
      return;
    }
    report.is(flow.storeNow.current.ear, "left", "the ear chosen again is the ear kept");

    // The same day as the "Yes": after the setup is done again the lying-flat
    // question is asked again, though it was answered that day.
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);
    if (
      !(await pinch(flow, "None of these", report)) ||
      !(await pinch(flow, "None of these", report)) ||
      !(await pinch(flow, "Yes", report))
    ) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "stop-flat", "a second time, on one day: the card after Yes");
    report.check(
      flow.storeNow.current.flatAskedOnDay === flow.dayNowForTest,
      "the question is on record as asked that day",
    );
    if (!(await setupAgain(flow, report, "Right", "3"))) {
      report.finish();
      return;
    }
    if (
      !(await pinch(flow, "None of these", report)) ||
      !(await pinch(flow, "None of these", report))
    ) {
      report.finish();
      return;
    }
    report.is(
      flow.cardsNow.shownId,
      "flat-question",
      "after the setup is done again the lying-flat question is asked again the same day",
    );
    report.check(!session.isRunning() && !session.ringVisible(), "and no ring before it is answered");

    report.finish();
  }
}

/**
 * From the lying-flat stop card to the safety screens, the only way there is:
 * the second button, a setup card with nothing chosen and no Start, both rows
 * chosen, then Start. Each step checks that the stop is still standing until
 * the last one.
 */
async function setupAgain(flow: Flow, report: Report, ear: string, count: string): Promise<boolean> {
  if (!(await pinch(flow, SETUP_AGAIN, report))) {
    return false;
  }
  report.is(flow.cardsNow.shownId, "setup", JSON.stringify(SETUP_AGAIN) + " opens the clinician's screen");
  report.is(
    JSON.stringify(flow.cardsNow.setupNow),
    JSON.stringify({ ear: "", sessionsADay: 0 }),
    "with no ear marked and no count marked",
  );
  report.check(
    flow.cardsNow.buttonLabels.indexOf("Start") < 0,
    "and no Start to press: " + JSON.stringify(flow.cardsNow.buttonLabels),
  );
  report.check(flow.storeNow.current.stopUntilSetup, "opening it lifts nothing");
  if (!(await pinch(flow, ear, report))) {
    return false;
  }
  report.check(
    flow.cardsNow.buttonLabels.indexOf("Start") < 0 && flow.storeNow.current.stopUntilSetup,
    "with only the ear chosen there is still no Start, and the stop stands",
  );
  if (!(await pinch(flow, count, report))) {
    return false;
  }
  report.check(flow.cardsNow.buttonLabels.indexOf("Start") >= 0, "with both chosen, Start is offered");
  report.check(flow.storeNow.current.stopUntilSetup, "and the stop still stands until it is pressed");
  if (!(await pinch(flow, "Start", report))) {
    return false;
  }
  report.is(flow.cardsNow.shownId, "safety-1", "Start on the setup done again goes on to the safety screens");
  report.check(!flow.storeNow.current.stopUntilSetup, "and that is what lifts the stop");
  return true;
}
