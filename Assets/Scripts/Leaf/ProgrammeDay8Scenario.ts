// Day 8 of the programme, "Yes, it has": a week of sessions has not cleared
// the spinning, so the Lens prompts a return to the clinician once that day
// and then goes on to the safety screens (devpost/clinical-spec.md 2.5:
// "at the latest after 1 week of home sessions"; devpost/visual-spec.md 9,
// "After a week"). It is a prompt, not a stop.
//
// The week is a real one: seven days of sessions, each day ended with "Skip
// ahead to 9:00 a.m. tomorrow", which is the only way the day moves inside
// Lens Studio. That is fourteen quick sessions, so this scenario runs for a
// couple of minutes.
//
// It ends on the rule that must outlive every new card: a "Yes" on a safety
// screen still stops the sessions for the day, whatever was answered before.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { programmeDay, recordDays } from "../Logic/Memory";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";
import { daysOfSessions, skipToTomorrow } from "./ProgrammeRunner";

const TITLE = "A week of sessions";
const BODY =
  "In one trial 95% of people were clear of spinning within a week. Contact your clinician " +
  "now: another canal or another cause may need checking.";

@component
export class ProgrammeDay8Scenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] day-8 both-modes";
    const report = new Report(tag);
    print(tag + ': on the eighth day "Yes, it has" shows the week card once, then the safety screens.');

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 2, SCENARIO_DAY);
    await sleep(400);

    // Days 1 to 7, the question answered "Yes, it has" each morning from day 2.
    if (!(await daysOfSessions(flow, report, 7)) || !(await skipToTomorrow(flow, report))) {
      report.finish();
      return;
    }
    report.check(
      recordDays(flow.storeNow.current).length === 7,
      "seven days of sessions are on record: " + recordDays(flow.storeNow.current).length,
    );
    report.check(
      programmeDay(flow.storeNow.current, flow.dayNowForTest) === 8,
      "it is day 8 of the programme: " + programmeDay(flow.storeNow.current, flow.dayNowForTest),
    );

    // Day 8 opens on the question, and the week card comes after its answer.
    report.is(flow.cardsNow.shownId, "spin-question", "day 8 opens on the question");
    if (!(await pinch(flow, "Yes, it has", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "week-of-sessions", 'the card after "Yes, it has" on day 8');
    report.is(flow.stageNow, "week", "the stage");
    const card = flow.cardsNow.shownText;
    report.check(card !== null, "the card has words to read");
    if (card !== null) {
      report.is(card.title, TITLE, "its title");
      report.is(card.body, BODY, "its body, from visual-spec.md 9");
      report.check(!card.framed, "it has no frame: it is a prompt, not a stop");
    }
    report.check(
      flow.cardsNow.buttonLabels.length === 1 && flow.cardsNow.buttonLabels[0] === "OK",
      "it carries one button, OK: " + JSON.stringify(flow.cardsNow.buttonLabels),
    );
    report.check(!session.isRunning() && !session.ringVisible(), "no ring while it is up");
    report.check(!flow.storeNow.current.ended, "the programme has not ended: it is not a stop");

    if (!(await pinch(flow, "OK", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "safety-1", "OK goes on to the safety screens");

    // Once a day: a second start the same day shows neither card again.
    flow.begin();
    await sleep(400);
    report.is(
      flow.cardsNow.shownId,
      "safety-1",
      "a second start the same day shows neither the question nor the week card",
    );

    // A safety "Yes" still wins, whatever the new cards did before it.
    if (!(await pinch(flow, "Yes, one of these", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "stop-emergency", "a safety Yes on day 8 still stops the session");
    report.check(!session.ringVisible(), "and no ring appears");
    if (!(await pinch(flow, "Close", report))) {
      report.finish();
      return;
    }
    report.is(flow.cardsNow.shownId, "", "Close leaves nothing up");
    flow.begin();
    await sleep(400);
    report.is(
      flow.cardsNow.shownId,
      "stop-emergency",
      "and a new start the same day shows the stop card, before any other card",
    );

    report.finish();
  }
}
