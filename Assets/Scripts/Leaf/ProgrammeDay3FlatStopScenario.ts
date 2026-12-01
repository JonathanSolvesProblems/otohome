// A lying-flat stop that is still standing on day 3 of the programme. A start
// that day shows the lying-flat stop card: not "A day without spinning", which
// is due that morning, not the week card, and not the safety screens.
//
// A stop comes before everything the programme's end added (Logic/Memory.ts,
// opensOn). That order used to be written out twice, once in the function the
// unit tests check and once in the flow, which never called it. The flow now
// asks opensOn (Logic/FlowRule.ts, beginSession), and this is the same order
// seen from the Lens: real sessions, real pinches, and the card that is up.
//
// The day moves the way it moves inside Lens Studio: every session of day 1
// is done and "Skip ahead to 9:00 a.m. tomorrow" is pressed. Once the stop
// stands there is no record card to skip ahead from, so day 3 is set on the
// flow directly, as the lying-flat scenario sets its later day.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { OPENS_STOP, opensOn, programmeDay, spinQuestionDue, weekCardDue } from "../Logic/Memory";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";
import { sessionsOfTheDay, skipToTomorrow } from "./ProgrammeRunner";

const TITLE = "Not today";
const BODY =
  "Stop the sessions and contact your clinician. Spinning from turning the head while flat can " +
  "mean a different canal, which needs a different manoeuvre.";

/** The cards a start must not open on while the stop stands. */
const NOT_THESE = ["spin-question", "week-of-sessions", "safety-1", "safety-2", "flat-question"];

@component
export class ProgrammeDay3FlatStopScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] day-3-flat-stop both-modes";
    const report = new Report(tag);
    print(tag + ": a lying-flat stop still standing on day 3 is what a start opens on.");

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 2, SCENARIO_DAY);
    await sleep(400);

    // Day 1, every session, then tomorrow.
    if (!(await sessionsOfTheDay(flow, report, "day 1")) || !(await skipToTomorrow(flow, report))) {
      report.finish();
      return;
    }

    // Day 2: the question, the safety screens, and "Yes" to lying flat.
    report.is(flow.cardsNow.shownId, "spin-question", "day 2 opens on the question");
    if (
      !(await pinch(flow, "Yes, it has", report)) ||
      !(await pinch(flow, "None of these", report)) ||
      !(await pinch(flow, "None of these", report))
    ) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "flat-question", "day 2: the lying-flat question before the day's first session");
    if (!(await pinch(flow, "Yes", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "stop-flat", "day 2: the card after Yes");
    report.check(flow.storeNow.current.stopUntilSetup, "the stop is written down, until the setup is done again");
    if (!(await pinch(flow, "Close", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "", "Close leaves nothing up");

    // Day 3. The day question is due this morning, behind the stop.
    const day3 = flow.dayNowForTest + 1;
    flow.setDay(day3);
    flow.begin();
    await sleep(400);
    report.check(
      programmeDay(flow.storeNow.current, day3) === 3,
      "it is day 3 of the programme: " + programmeDay(flow.storeNow.current, day3),
    );
    report.check(
      spinQuestionDue(flow.storeNow.current, day3),
      "the day question is due that morning, so the check means something",
    );
    report.is(flow.cardsNow.shownId, "stop-flat", "a start on day 3 shows the lying-flat stop card");
    report.is(flow.stageNow, "stopped-safety", "as a stop");
    report.check(
      NOT_THESE.indexOf(flow.cardsNow.shownId) < 0,
      "not the day question, the week card or the safety screens",
    );
    report.is(
      opensOn(flow.storeNow.current, day3),
      OPENS_STOP,
      "which is what opensOn, the order the unit tests check, says a start opens on",
    );
    const card = flow.cardsNow.shownText;
    report.check(card !== null, "the card has words to read");
    if (card !== null) {
      report.is(card.title, TITLE, "its title");
      report.is(card.body, BODY, "its body, from clinical-spec.md 2.3");
      report.check(card.framed, "it is framed, as the stop cards are");
    }
    report.check(!session.isRunning() && !session.ringVisible(), "and no ring");

    // Closed and started again the same day: the same card.
    if (!(await pinch(flow, "Close", report))) {
      report.finish();
      return;
    }
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "stop-flat", "closed and started again on day 3, it is the stop card again");

    // Day 9, where the week card is due as well: still the stop card.
    const day9 = day3 + 6;
    flow.setDay(day9);
    flow.begin();
    await sleep(400);
    report.check(
      programmeDay(flow.storeNow.current, day9) === 9 &&
        spinQuestionDue(flow.storeNow.current, day9) &&
        weekCardDue(flow.storeNow.current, day9),
      "on day 9 the day question and the week card are both due behind it",
    );
    report.is(flow.cardsNow.shownId, "stop-flat", "and a start on day 9 still shows the lying-flat stop card");
    report.check(!session.isRunning() && !session.ringVisible(), "with no ring");

    report.finish();
  }
}
