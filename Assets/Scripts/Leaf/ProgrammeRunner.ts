// Shared by the scenarios about the programme's end: the day-without-spinning
// question, the end card and the week card (devpost/visual-spec.md 9, "The
// programme's end"; devpost/clinical-spec.md 2.5).
//
// Those cards depend on which day of the programme it is, and the day here is
// moved the way it moves inside Lens Studio for a person: every session of the
// day is done, and then "Skip ahead to 9:00 a.m. tomorrow" is pressed on the
// record card. Nothing sets the day behind the flow's back, so a scenario that
// reaches day 8 has done a week of sessions to get there.
//
// To keep a week inside a couple of minutes each session is a quick one: the
// plain timer's five holds on a head that sits still, replayed sixty times
// faster than life. The safety screens, the lying-flat question, the
// calibration and the record card around it are the real ones, and every
// button is pressed through LEAF's own interactor, the same path a far-field
// pinch takes on the glasses.

import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Flow } from "../Flow";
import { nextSessionTime, sessionsToday } from "../Logic/Memory";
import { Report, pinch } from "./UiRunner";

const POLL_MS = 100;

/** A head that sits still, looking along the bed, for longer than five holds. */
const STILL_PATH: number[][] = [
  [0.0, 0.0, 0.0],
  [140.0, 0.0, 0.0],
];
/** Seconds of session time per second of real time. */
const QUICK_SPEED = 60;
/**
 * The plain timer completes step 5 at 125 s and the last ring takes 1.75 s to
 * close and fade, so the clock is stopped a little after that.
 */
const QUICK_END_S = 132;

export const TOMORROW = "Skip ahead to 9:00 a.m. tomorrow";

export async function waitFor(ready: () => boolean, withinMs: number): Promise<boolean> {
  const until = getTime() + withinMs / 1000;
  while (getTime() < until) {
    if (ready()) {
      return true;
    }
    await sleep(POLL_MS);
  }
  return ready();
}

/**
 * From the first safety screen to the record card: one whole session. The
 * lying-flat question is expected before the day's first session and not
 * before any other, and both are checked.
 */
export async function quickSession(
  flow: Flow,
  report: Report,
  which: string,
  firstOfTheDay: boolean,
): Promise<boolean> {
  flow.useReplayForNextSession(STILL_PATH, QUICK_SPEED, QUICK_END_S, false);
  report.is(flow.cardsNow.shownId, "safety-1", which + ": the first safety screen is up");
  if (!(await pinch(flow, "None of these", report))) {
    return false;
  }
  report.is(flow.cardsNow.shownId, "safety-2", which + ": the second safety screen is up");
  if (!(await pinch(flow, "None of these", report))) {
    return false;
  }
  if (firstOfTheDay) {
    report.is(
      flow.cardsNow.shownId,
      "flat-question",
      which + ": the lying-flat question is asked before the day's first session",
    );
    if (!(await pinch(flow, "No", report))) {
      return false;
    }
  }
  // The head is still, so the bed frame is set about a second later.
  const ran = await waitFor(() => flow.stageNow === "run" || flow.stageNow === "record", 8000);
  report.check(ran, which + ": the session began, with no further question");
  if (!ran) {
    return false;
  }
  const done = await waitFor(() => flow.stageNow === "record", 20000);
  report.is(flow.stageNow, "record", which + ": the session ran to its record card");
  return done;
}

/**
 * Every session of one day, starting from the first safety screen and ending
 * on the record card of the day's last session, which is the card that offers
 * tomorrow. Between two sessions of the same day "Skip ahead" is pressed, and
 * what it opens on must be the safety screens: nothing is asked twice a day.
 */
export async function sessionsOfTheDay(
  flow: Flow,
  report: Report,
  dayName: string,
): Promise<boolean> {
  const perDay = flow.storeNow.current.sessionsADay;
  for (let n = 1; n <= perDay; n += 1) {
    const which = dayName + ", session " + n;
    if (!(await quickSession(flow, report, which, n === 1))) {
      return false;
    }
    const done = sessionsToday(flow.storeNow.current, flow.dayNowForTest).length;
    report.check(done === n, which + ": " + done + " sessions are on record for the day");
    if (n < perDay) {
      const skip = "Skip ahead to " + nextSessionTime(perDay, n);
      if (!(await pinch(flow, skip, report))) {
        return false;
      }
      report.is(
        flow.cardsNow.shownId,
        "safety-1",
        which + ": the next session the same day opens on the safety screens",
      );
    }
  }
  report.check(
    flow.cardsNow.buttonLabels.indexOf(TOMORROW) >= 0,
    dayName + ": the last record card of the day offers " + JSON.stringify(TOMORROW),
  );
  return true;
}

/**
 * "Skip ahead to 9:00 a.m. tomorrow", pressed on the record card of the day's
 * last session: the one way the day moves on inside Lens Studio.
 */
export async function skipToTomorrow(flow: Flow, report: Report): Promise<boolean> {
  const before = flow.dayNowForTest;
  if (!(await pinch(flow, TOMORROW, report))) {
    return false;
  }
  report.check(
    flow.dayNowForTest === before + 1,
    "Skip ahead moved the day on by one: " + before + " to " + flow.dayNowForTest,
  );
  return flow.dayNowForTest === before + 1;
}

/**
 * Days 1 to `lastDay` of the programme, each with all its sessions, answering
 * "Yes, it has" each morning from day 2. Ends on the record card of
 * `lastDay`'s last session. Along the way it checks that the question is asked
 * every morning from the second day and that the week card never follows it
 * before day 8.
 */
export async function daysOfSessions(flow: Flow, report: Report, lastDay: number): Promise<boolean> {
  for (let day = 1; day <= lastDay; day += 1) {
    const name = "day " + day;
    if (day >= 2) {
      report.is(flow.cardsNow.shownId, "spin-question", name + " opens on the question");
      if (!(await pinch(flow, "Yes, it has", report))) {
        return false;
      }
      if (day < 8) {
        report.is(
          flow.cardsNow.shownId,
          "safety-1",
          name + ": the safety screens follow, with no week card yet",
        );
      }
    } else {
      report.is(flow.cardsNow.shownId, "safety-1", name + " opens on the safety screens");
    }
    if (flow.cardsNow.shownId !== "safety-1") {
      return false;
    }
    if (!(await sessionsOfTheDay(flow, report, name))) {
      return false;
    }
    if (day < lastDay && !(await skipToTomorrow(flow, report))) {
      return false;
    }
  }
  return true;
}
