// "No, not once" ends the programme on the person's own word, so it must not
// be reachable by a pinch that was meant for the card before it. On day 2 the
// card before the question is the record card of day 1's last session, and its
// "Skip ahead" button is where the question's "No, not once" will appear. A
// quick double pinch there lands its second half on the question the instant
// it goes up.
//
// A card ignores a press made in its first moments. This presses "No, not
// once" the instant its button exists and checks that nothing moves and
// nothing is written, then presses it again once the card has been up long
// enough to read and checks that it does end the programme.
//
// The check only means something when the quick press did land inside those
// first moments, so the card says when the press reached it and a press that
// landed late is tried again, up to three times (doublePinch in UiRunner.ts).
// Each try does day 1's sessions again, because the card before the question
// is that day's last record card.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, doublePinch, findFlow, pinch, pinchAtOnce } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";
import { TOMORROW, sessionsOfTheDay, waitFor } from "./ProgrammeRunner";

const ATTEMPTS = 3;

@component
export class ProgrammeDoublePinchScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] day-2-double-pinch both-modes";
    const report = new Report(tag);
    print(tag + ': a double pinch on the card before it cannot answer "No, not once".');

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);

    // The first half of the double pinch: "Skip ahead to 9:00 a.m. tomorrow"
    // on the record card of day 1's last session, with nothing waited out
    // after it.
    const firstHalf = async (): Promise<boolean> => {
      flow.restartForScenario("right", 2, SCENARIO_DAY);
      await sleep(400);
      if (!(await sessionsOfTheDay(flow, report, "day 1"))) {
        return false;
      }
      if (flow.cardsNow.shownId !== "record") {
        report.is(flow.cardsNow.shownId, "record", "the card before the question is the record card");
        return false;
      }
      await waitFor(() => flow.cardsNow.settled, 3000);
      if (!(await pinchAtOnce(TOMORROW, flow.cardsNow))) {
        report.check(false, "the first pinch reached " + JSON.stringify(TOMORROW));
        return false;
      }
      return true;
    };

    // The second half: the instant the question's button exists, before anyone
    // could have read it.
    const quick = await doublePinch(tag, report, flow, "spin-question", "No, not once", ATTEMPTS, firstHalf);
    if (quick === null) {
      report.finish();
      return;
    }
    report.check(!quick.taken, "the card ignored that press");
    await sleep(900);

    report.is(flow.cardsNow.shownId, "spin-question", "the question is still up, unanswered");
    report.is(flow.stageNow, "spin-question", "and the flow has not moved past it");
    report.check(!flow.storeNow.current.ended, "the programme has not ended");
    report.check(
      flow.storeNow.current.spinAskedOnDay !== flow.dayNowForTest,
      "nothing was written down as an answer",
    );
    report.check(!session.isRunning() && !session.ringVisible(), "and no ring");

    // Read and then answered, the same button does end the programme, so what
    // was ignored was the timing and not the press.
    if (!(await pinch(flow, "No, not once", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "sessions-end", "read and then answered, the same button ends it");
    report.check(flow.storeNow.current.ended, "and the programme is marked ended");

    report.finish();
  }
}
