// Day 2 of the programme, "Yes, it has": the spinning is still there, so the
// safety screens follow and the session runs as it does on any day. The
// question is asked once a day, before the day's first session and before the
// safety screens (devpost/visual-spec.md 9, "The programme's end").
//
// The day is moved the way it moves inside Lens Studio: every session of day 1
// is done, and "Skip ahead to 9:00 a.m. tomorrow" is pressed.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { programmeDay, recordDays } from "../Logic/Memory";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";
import { quickSession, sessionsOfTheDay, skipToTomorrow } from "./ProgrammeRunner";

const TITLE = "A day without spinning";
const BODY = "In the last 24 hours, has lying down, rolling over or looking up set off spinning?";

@component
export class ProgrammeDay2YesScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] day-2-yes both-modes";
    const report = new Report(tag);
    print(tag + ': on the second day "Yes, it has" goes on to the safety screens and a session.');

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 2, SCENARIO_DAY);
    await sleep(400);

    if (!(await sessionsOfTheDay(flow, report, "day 1")) || !(await skipToTomorrow(flow, report))) {
      report.finish();
      return;
    }

    // Day 2 opens on the question, before either safety screen.
    report.is(flow.cardsNow.shownId, "spin-question", "day 2 opens on the question");
    report.is(flow.stageNow, "spin-question", "the stage on day 2");
    report.check(
      programmeDay(flow.storeNow.current, flow.dayNowForTest) === 2,
      "it is day 2 of the programme",
    );
    report.check(!session.isRunning() && !session.ringVisible(), "no ring while it is asked");
    const card = flow.cardsNow.shownText;
    report.check(card !== null, "the card has words to read");
    if (card !== null) {
      report.is(card.title, TITLE, "its title");
      report.is(card.body, BODY, "its body, from visual-spec.md 9");
      report.check(!card.framed, "it is not framed: it is a question, not a stop");
    }
    const labels = flow.cardsNow.buttonLabels;
    report.check(
      labels.length === 2 && labels[0] === "Yes, it has" && labels[1] === "No, not once",
      "its two answers are up: " + JSON.stringify(labels),
    );

    if (!(await pinch(flow, "Yes, it has", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "safety-1", '"Yes, it has" goes on to the safety screens');
    report.check(
      flow.storeNow.current.spinAskedOnDay === flow.dayNowForTest,
      "the answer was written down for today",
    );
    report.check(!flow.storeNow.current.ended, "and the programme has not ended");

    // The session can run: the safety screens, the lying-flat question of a new
    // day, the calibration and five holds, to a record card.
    if (!(await quickSession(flow, report, "day 2, session 1", true))) {
      report.finish();
      return;
    }
    report.check(
      recordDays(flow.storeNow.current).length === 2,
      "day 2's session is on record beside day 1's",
    );

    // Asked once a day: the day's second session opens on the safety screens.
    if (!(await pinch(flow, "Skip ahead to 5:00 p.m.", report))) {
      report.finish();
      return;
    }
    report.is(
      flow.cardsNow.shownId,
      "safety-1",
      "the second session of day 2 is not asked the question again",
    );
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "safety-1", "and neither is a new start the same day");

    report.finish();
  }
}
