// Day 1 of the programme: "A day without spinning" is not asked. A person
// cannot have gone a day without spinning on the day they began, so the
// question waits for the second day (devpost/visual-spec.md 9, "The
// programme's end").
//
// Every button is pressed through LEAF's own interactor, the same path a
// far-field pinch takes on the glasses.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { programmeDay } from "../Logic/Memory";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";
import { quickSession } from "./ProgrammeRunner";

@component
export class ProgrammeDay1Scenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] day-1 both-modes";
    const report = new Report(tag);
    print(tag + ': on the first day "A day without spinning" is not asked.');

    const flow = findFlow();
    await sleep(1200);
    flow.restartForScenario("right", 2, SCENARIO_DAY);
    await sleep(400);

    report.is(flow.cardsNow.shownId, "safety-1", "the first start opens on the safety screens");
    report.check(
      programmeDay(flow.storeNow.current, flow.dayNowForTest) === 0,
      "before any session is done there is no day 1 yet",
    );

    if (!(await quickSession(flow, report, "day 1, session 1", true))) {
      report.finish();
      return;
    }
    report.check(
      flow.storeNow.current.firstDay === SCENARIO_DAY,
      "the first session done sets the first day: " + flow.storeNow.current.firstDay,
    );
    report.check(
      programmeDay(flow.storeNow.current, flow.dayNowForTest) === 1,
      "and today is day 1 of the programme",
    );

    // The second session of the same day: still day 1, still no question.
    if (!(await pinch(flow, "Skip ahead to 5:00 p.m.", report))) {
      report.finish();
      return;
    }
    report.is(
      flow.cardsNow.shownId,
      "safety-1",
      "the second session of day 1 opens on the safety screens, not the question",
    );

    // And a start from nothing, the same day.
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "safety-1", "a new start on day 1 does too");
    report.check(
      flow.storeNow.current.spinAskedOnDay === -1,
      "the question has never been asked: " + flow.storeNow.current.spinAskedOnDay,
    );
    report.check(!flow.storeNow.current.ended, "and the programme has not ended");

    report.finish();
  }
}
