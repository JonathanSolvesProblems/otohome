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
//
// The check only means something when the quick press did land inside those
// first moments. LEAF's pinch takes about eight frames, so on a slow stretch
// of the preview it lands after them, and the Lens is then right to take it.
// The card says when the press reached it (doublePinch in UiRunner.ts), and a
// press that landed late is tried again, up to five times, rather than
// reported as the Lens answering a screen unread.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, doublePinch, findFlow, pinch, pinchAtOnce } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";

const QUICK_MS = 10;
const ATTEMPTS = 5;

@component
export class DoublePinchScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] double-pinch both-modes";
    const report = new Report(tag);
    print(tag + ": a quick second pinch does not answer the screen it has not read.");

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);

    // The first half of the double pinch, with nothing waited out after it:
    // the second half has to land while the next screen is still new.
    const firstHalf = async (): Promise<boolean> => {
      flow.restartForScenario("right", 3, SCENARIO_DAY);
      await sleep(400);
      if (flow.cardsNow.shownId !== "safety-1") {
        report.is(flow.cardsNow.shownId, "safety-1", "the first safety screen is up");
        return false;
      }
      await waitFor(() => flow.cardsNow.settled, 3000);
      if (!(await pinchAtOnce("None of these", flow.cardsNow))) {
        report.check(false, "the first pinch reached the first screen's button");
        return false;
      }
      return true;
    };

    // The second half: the instant the new screen's button exists, before
    // anyone could have read the six signs on it.
    const quick = await doublePinch(tag, report, flow, "safety-2", "None of these", ATTEMPTS, firstHalf);
    if (quick === null) {
      report.finish();
      return;
    }
    report.check(!quick.taken, "the card ignored that press");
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
