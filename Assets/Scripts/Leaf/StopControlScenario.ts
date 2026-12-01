// Not from the control set: the Stop control beside the ring, which
// design-brief.md asks for under "Hands and input" and the control set does not
// cover. Stop ends the session and shows "Stopped." with a button back to the
// start, and nothing is recorded.
//
// What "ends" has to mean is checked here too: the session clock stops where
// it stopped, no further grain settles into a ring that is gone, and the Stop
// control itself goes with it. A count that went on running behind a cleared
// ring would be a count of a manoeuvre nobody was doing.
//
// The button is pressed through LEAF's own interactor, the same path a
// far-field pinch takes on the glasses.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { C1_HEAD_AWARE } from "./OtohomeControlSet";
import { Report, answerTheScreens, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";

const POLL_MS = 100;

@component
export class StopControlScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] Stop both-modes";
    const report = new Report(tag);
    print(tag + ": Stop beside the ring ends the session and records nothing.");

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);

    // A path long enough that the session is still running when Stop is pressed.
    flow.useReplayForNextSession(C1_HEAD_AWARE.keyframes, 4, C1_HEAD_AWARE.endS, true);
    if (!(await answerTheScreens(flow, report, "the session"))) {
      report.finish();
      return;
    }

    // The Stop control goes up on the frame after the ring is first drawn.
    const until = getTime() + 8;
    while (getTime() < until && flow.stopCardsNow.shownId !== "stop-control") {
      await sleep(POLL_MS);
    }
    report.is(flow.stopCardsNow.shownId, "stop-control", "the Stop control is up beside the ring");
    report.check(
      flow.stopCardsNow.buttonLabels.length === 1 && flow.stopCardsNow.buttonLabels[0] === "Stop",
      "it carries one button, Stop: " + JSON.stringify(flow.stopCardsNow.buttonLabels),
    );
    report.check(session.isRunning(), "the session is running before Stop is pressed");
    const before = flow.storeNow.current.days.length;

    // Wait until the count is actually running, so "no grain is added" is a
    // claim about a ring that had grains in it a moment ago.
    const counting = getTime() + 20;
    while (getTime() < counting && session.grainsShown() === 0) {
      await sleep(POLL_MS);
    }
    const grainsBefore = session.grainsShown();
    report.check(grainsBefore > 0, "grains were settling before Stop: " + grainsBefore);
    report.check(
      session.getSaid().length > 0,
      "the session had been speaking before Stop: " + session.getSaid().length + " lines",
    );

    if (await pinch(flow, "Stop", report, flow.stopCardsNow)) {
      report.check(!session.isRunning(), "the session stopped");
      report.check(!session.ringVisible(), "the ring is gone");
      report.is(session.getLine(), "", "the one line is cleared");

      // The clock stops where it stopped, and no grain settles after it.
      const clockAt = session.getSessionTimeS();
      const saidAtStop = session.getSaid().length;
      report.is(session.grainsShown() + "", "0", "no grain is left in a ring that is gone");
      report.check(
        !session.isStopControlShown() && flow.stopCardsNow.shownId === "",
        "the Stop control went with the ring: " + JSON.stringify(flow.stopCardsNow.shownId),
      );
      await sleep(1500);
      report.is(
        session.getSessionTimeS().toFixed(2),
        clockAt.toFixed(2),
        "the session clock stopped where Stop was pressed",
      );
      report.is(session.grainsShown() + "", "0", "and no grain was added after it");
      report.check(
        session.getSaid().length === saidAtStop,
        "nothing was said after Stop: " + (session.getSaid().length - saidAtStop) + " lines",
      );

      report.is(flow.stageNow, "stopped", "the stage after Stop");
      report.is(flow.cardsNow.shownId, "stopped", "the card after Stop");
      report.check(
        flow.cardsNow.buttonLabels.length === 1 &&
          flow.cardsNow.buttonLabels[0] === "Back to the start",
        "it carries one button back to the start: " +
          JSON.stringify(flow.cardsNow.buttonLabels),
      );
      report.check(
        flow.storeNow.current.days.length === before,
        "nothing was recorded: a session that was stopped is not a session that was held",
      );
    }

    if (await pinch(flow, "Back to the start", report)) {
      report.is(flow.cardsNow.shownId, "safety-1", "the start is the safety check");
    }

    report.finish();
  }
}
