// Day 2 of the programme, "No, not once": 24 hours without positional
// spinning is where the home sessions end (devpost/clinical-spec.md 2.5,
// Radtke 2004). The end card goes up with the date of the follow-up visit, the
// programme is marked ended, and from then on a start shows that card again
// and never a ring, until the clinician setup is done again. Doing the setup
// again keeps the record and starts the count of days again.
//
// Close is not the way to that setup: it closes the card and the next start
// shows it again. The way on is the card's second button, "Set up again with
// my clinician", and a setup card that opens with nothing chosen.
//
// The day is moved the way it moves inside Lens Studio: every session of day 1
// is done, and "Skip ahead to 9:00 a.m. tomorrow" is pressed. Once the
// programme has ended there is no record card to skip ahead from, so the later
// day is set on the flow directly, as the lying-flat scenario sets it.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { dateOfDay, monthAfter, programmeDay, recordDays, sessionsToday } from "../Logic/Memory";
import { dayAndMonth } from "../Logic/Words";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";
import { quickSession, sessionsOfTheDay, skipToTomorrow } from "./ProgrammeRunner";

const TITLE = "You can stop the sessions";
const SETUP_AGAIN = "Set up again with my clinician";

@component
export class ProgrammeDay2NoScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] day-2-no both-modes";
    const report = new Report(tag);
    print(tag + ': on the second day "No, not once" ends the programme until setup is done again.');

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 2, SCENARIO_DAY);
    await sleep(400);

    if (!(await sessionsOfTheDay(flow, report, "day 1")) || !(await skipToTomorrow(flow, report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "spin-question", "day 2 opens on the question");

    if (!(await pinch(flow, "No, not once", report))) {
      report.finish();
      return;
    }

    // The end card, with its date: one month after the day of the first session.
    const date = dateOfDay(monthAfter(SCENARIO_DAY));
    const followUp = dayAndMonth(date[2], date[1]);
    const body =
      "24 hours without positional spinning is where the home sessions end. Tell your clinician " +
      "at your follow-up visit, by " +
      followUp +
      ". If the spinning comes back, contact them before you start again.";
    report.is(flow.cardsNow.shownId, "sessions-end", 'the card after "No, not once"');
    report.is(flow.stageNow, "ended", "the stage after it");
    const card = flow.cardsNow.shownText;
    report.check(card !== null, "the card has words to read");
    if (card !== null) {
      report.is(card.title, TITLE, "its title");
      report.is(card.body, body, "its body, with the follow-up date " + followUp);
      report.check(!card.framed, "it has no frame: it is not a stop for danger");
    }
    report.is(
      JSON.stringify(flow.cardsNow.buttonLabels),
      JSON.stringify(["Close", SETUP_AGAIN]),
      "it carries Close and the way to the clinician's setup",
    );
    report.check(flow.storeNow.current.ended, "the programme is marked ended");
    report.check(!session.isRunning() && !session.ringVisible(), "no ring appears");
    report.check(
      sessionsToday(flow.storeNow.current, flow.dayNowForTest).length === 0,
      "no session was done on the day it ended",
    );

    // Close is not a way back in, and not the way to the setup either. It
    // closes the card, and a new start shows the end card again.
    if (!(await pinch(flow, "Close", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "", "Close leaves nothing up");
    report.is(flow.stageNow, "idle", "and the flow at rest");
    report.check(flow.storeNow.current.ended, "the programme is still ended after Close");
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "sessions-end", "a new start the same day shows the end card again");
    report.check(!session.isRunning() && !session.ringVisible(), "and no ring");

    // A month of starts later it is still the end card. The follow-up date,
    // counted from the first session, was yesterday by then, so the card no
    // longer gives it as a visit to come: it says to tell the clinician now,
    // and when the visit was due, with the year.
    flow.setDay(SCENARIO_DAY + 31);
    flow.begin();
    await sleep(400);
    report.is(flow.cardsNow.shownId, "sessions-end", "and a month later it is still up");
    const later = flow.cardsNow.shownText;
    const overdue =
      "24 hours without positional spinning is where the home sessions end. Tell your clinician " +
      "now; the follow-up visit was due by " +
      followUp +
      " " +
      date[0] +
      ". If the spinning comes back, contact them before you start again.";
    report.check(later !== null, "the card has words to read");
    if (later !== null) {
      report.is(later.body, overdue, "its body, now that the follow-up date has passed");
    }
    report.check(!session.ringVisible(), "no ring, a month of starts later");

    // The setup done again is what starts the programme again, and the way
    // to it is the second button: a setup card with nothing chosen and no
    // Start until both rows are.
    const daysBefore = recordDays(flow.storeNow.current).length;
    if (!(await pinch(flow, SETUP_AGAIN, report))) {
      report.finish();
      return;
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
    report.check(flow.storeNow.current.ended, "opening it lifts nothing");
    if (!(await pinch(flow, "Right", report)) || !(await pinch(flow, "2", report))) {
      report.finish();
      return;
    }
    report.check(flow.cardsNow.buttonLabels.indexOf("Start") >= 0, "with both chosen, Start is offered");
    if (!(await pinch(flow, "Start", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "safety-1", "the setup done again opens on the safety screens");
    report.check(!flow.storeNow.current.ended, "the end is lifted");
    report.check(
      recordDays(flow.storeNow.current).length === daysBefore && daysBefore === 1,
      "the record stays: " + recordDays(flow.storeNow.current).length + " day of sessions",
    );
    report.check(
      programmeDay(flow.storeNow.current, flow.dayNowForTest) === 0,
      "and the count of days is waiting for a first session",
    );

    // A session can start, and it is day 1 again.
    if (!(await quickSession(flow, report, "after the setup, session 1", true))) {
      report.finish();
      return;
    }
    report.check(
      flow.storeNow.current.firstDay === SCENARIO_DAY + 31,
      "the count of days starts again from this session: " + flow.storeNow.current.firstDay,
    );
    report.check(
      programmeDay(flow.storeNow.current, flow.dayNowForTest) === 1,
      "today is day 1 of the programme",
    );
    if (!(await pinch(flow, "Skip ahead to 5:00 p.m.", report))) {
      report.finish();
      return;
    }
    report.is(
      flow.cardsNow.shownId,
      "safety-1",
      "and on day 1 the question is not asked",
    );

    report.finish();
  }
}
