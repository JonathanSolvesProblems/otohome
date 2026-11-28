// Not from the control set, which covers the first safety screen only (C8).
// This is the second one: clinical-spec.md 2.1 lists six signs whose answer is
// "Do not start. Contact your clinician today", and the Lens has to hold that
// answer. Closing the card is not a way back into the session: for the rest of
// that day a new start shows the same card again, never a ring.
//
// Every button is pressed through LEAF's own interactor, the same path a
// far-field pinch takes on the glasses.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";

/** clinical-spec.md 2.1, as visual-spec.md 9 words it for the card. */
const TITLE = "Not today";
const BODY =
  "Contact your clinician today before you do this again. What you describe needs checking first.";

@component
export class SafetyTwoYesScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] safety-2-yes both-modes";
    const report = new Report(tag);
    print(tag + ': "Yes" on the second safety screen stops the session, and keeps it stopped.');

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);

    report.is(flow.cardsNow.shownId, "safety-1", "the first safety screen is up");
    if (!(await pinch(flow, "None of these", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "safety-2", "the second safety screen is up");
    const labels = flow.cardsNow.buttonLabels;
    report.check(
      labels.length === 2 && labels[0] === "None of these" && labels[1] === "Yes, one of these",
      "the two equal-weight answers are up: " + JSON.stringify(labels),
    );

    if (!(await pinch(flow, "Yes, one of these", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "stop-clinician", "the card after Yes");
    report.is(flow.stageNow, "stopped-safety", "the stage after Yes");
    const card = flow.cardsNow.shownText;
    report.check(card !== null, "the card has words to read");
    if (card !== null) {
      report.is(card.title, TITLE, "its title");
      report.is(card.body, BODY, "its body, from clinical-spec.md 2.1");
      report.check(card.framed, "it is framed, as the stop cards are");
      report.check(
        card.buttons.length === 1 && card.buttons[0].label === "Close",
        "it carries one button, Close: " + JSON.stringify(flow.cardsNow.buttonLabels),
      );
    }
    report.check(!session.isRunning(), "the session is not running");
    report.check(!session.ringVisible(), "no ring appears");
    report.check(flow.storeNow.current.days.length === 0, "nothing was recorded");

    // Close, and then a new start the same day. The answer stands.
    if (!(await pinch(flow, "Close", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "", "Close leaves nothing up");
    report.is(flow.stageNow, "idle", "and the flow idle");

    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "stop-clinician", "a new start the same day shows it again");
    report.is(flow.stageNow, "stopped-safety", "and not the safety screens");
    report.check(!session.ringVisible(), "still no ring");

    // The next day the safety screens come back, as clinical-spec.md's own
    // wording says: it is today's session that is not to be done.
    flow.setDay(SCENARIO_DAY + 1);
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "safety-1", "the next day the check comes back");

    report.finish();
  }
}
