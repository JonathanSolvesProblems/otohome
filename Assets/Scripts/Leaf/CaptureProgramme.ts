// Shared by the three captures of the programme's end: CaptureDayWithoutSpinning,
// CaptureSessionsEnd and CaptureWeek. They are captures, not tests: each holds
// one frame still so it can be photographed.
//
// The three cards of the programme's end (devpost/visual-spec.md 9). Each
// frame is reached the way a person reaches it inside Lens Studio: the first
// session is done on 27 November, every session of each day is done, and the
// day is moved on with "Skip ahead to 9:00 a.m. tomorrow". Nothing sets the
// day behind the flow's back. 27 November is chosen so the end card's date
// reads as the spec's own example does, "by 27 December".

import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { dayOfDate } from "../Logic/Memory";
import { Flow } from "../Flow";
import { Report, findFlow } from "./UiRunner";
import { daysOfSessions, skipToTomorrow } from "./ProgrammeRunner";

const FIRST_DAY = dayOfDate(2026, 11, 27);

/** Run days 1 to `lastDay` and press through to the next morning's question. */
export async function toTheQuestion(what: string, perDay: number, lastDay: number): Promise<Flow | null> {
  const flow = findFlow();
  const report = new Report("[otohome-leaf] capture " + what);
  await sleep(1000);
  flow.restartForScenario("right", perDay, FIRST_DAY);
  await sleep(400);
  if (!(await daysOfSessions(flow, report, lastDay)) || !(await skipToTomorrow(flow, report))) {
    print("[otohome-leaf] capture " + what + ": did not reach day " + (lastDay + 1));
    return null;
  }
  if (flow.cardsNow.shownId !== "spin-question") {
    print("[otohome-leaf] capture " + what + ": day " + (lastDay + 1) + " opened on " + flow.cardsNow.shownId);
    return null;
  }
  return flow;
}

export function holding(what: string, flow: Flow): void {
  print(
    "[otohome-leaf] capture " +
      what +
      " holding: card=" +
      flow.cardsNow.shownId +
      " day=" +
      flow.dayNowForTest +
      " first_day=" +
      flow.storeNow.current.firstDay,
  );
}
