// The lying-flat question, asked before the day's first session. A "Yes" means
// the spinning may be coming from the horizontal canal, which the Epley does
// not treat: clinical-spec.md 2.3 says "stop the Epley program and contact the
// clinician", so this stop does not end with the day. Every later start shows
// the same card until the clinician setup is done again.
//
// Every button is pressed through LEAF's own interactor, the same path a
// far-field pinch takes on the glasses.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";

const TITLE = "Not today";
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

    // Close, then start again the same day: the stop stands.
    if (!(await pinch(flow, "Close", report))) {
      report.finish();
      return;
    }
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "stop-flat", "a new start the same day shows it again");

    // And a month later, because this stop is not about today.
    flow.setDay(SCENARIO_DAY + 30);
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "stop-flat", "and a month later, it is still up");
    report.check(!session.ringVisible(), "no ring, a month of starts later");

    // The one way on is the clinician's own screen, which Close opens, and
    // doing the setup again is what lifts the stop.
    if (!(await pinch(flow, "Close", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "setup", "Close opens the clinician's screen");
    if (!(await pinch(flow, "Start", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "safety-1", "the setup done again lifts the stop");
    report.check(
      !flow.storeNow.current.stopUntilSetup,
      "and the stop is forgotten with it",
    );

    report.finish();
  }
}
