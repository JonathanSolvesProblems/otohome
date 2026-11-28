// One pinch, one answer. The two safety screens carry the same two buttons in
// the same two places, so a quick double pinch lands the second press on the
// screen that has just appeared, which the person has not read. On these cards
// the button under it is an answer about their own symptoms, and two of them
// reach a ring with a screen unread.
//
// A card ignores a press made in its first moments. This presses the second
// screen the instant its button exists and checks that nothing moves, then
// presses it again once the card has been up long enough and checks that it
// does.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, findFlow, pinch, pinchAtOnce } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";

const QUICK_MS = 10;

@component
export class DoublePinchScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] double-pinch both-modes";
    const report = new Report(tag);
    print(tag + ": a quick second pinch does not answer the screen it has not read.");

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);

    report.is(flow.cardsNow.shownId, "safety-1", "the first safety screen is up");

    // The first half of the double pinch, with nothing waited out after it:
    // the second half has to land while the next screen is still new.
    await waitFor(() => flow.cardsNow.settled, 3000);
    if (!(await pinchAtOnce("None of these", flow.cardsNow))) {
      report.check(false, "the first pinch reached the first screen's button");
      report.finish();
      return;
    }

    // The second half: the instant the new screen's button exists, before
    // anyone could have read the six signs on it.
    const until = getTime() + 3;
    let fired = false;
    let afterS = -1;
    while (getTime() < until && !fired) {
      if (flow.cardsNow.shownId === "safety-2") {
        afterS = flow.cardsNow.shownForS;
        fired = await pinchAtOnce("None of these", flow.cardsNow);
      }
      if (!fired) {
        await sleep(QUICK_MS);
      }
    }
    report.check(
      fired && afterS >= 0 && afterS < 0.4,
      "the second pinch reached the new screen " + afterS.toFixed(2) + " s after it appeared",
    );
    await sleep(900);

    report.is(flow.cardsNow.shownId, "safety-2", "the second screen is still up, unanswered");
    report.is(flow.stageNow, "safety-2", "and the flow has not moved past it");
    report.check(!session.isRunning(), "no session started on a screen nobody read");
    report.check(!session.ringVisible(), "and no ring");

    // Answered properly, the same button does move the flow on, so what was
    // ignored was the timing and not the press.
    if (!(await pinch(flow, "None of these", report))) {
      report.finish();
      return;
    }
    report.is(
      flow.cardsNow.shownId,
      "flat-question",
      "read and then answered, the same button moves the flow on",
    );

    report.finish();
  }
}

async function waitFor(ready: () => boolean, withinMs: number): Promise<boolean> {
  const until = getTime() + withinMs / 1000;
  while (getTime() < until) {
    if (ready()) {
      return true;
    }
    await sleep(QUICK_MS);
  }
  return ready();
}
