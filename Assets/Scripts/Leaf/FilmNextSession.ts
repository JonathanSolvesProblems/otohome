// A tool for filming, not a test: it presses the flow at a person's pace for
// the demo video's footage. The shared parts are in FilmCommon.ts.
//
// The first session and the start of the next one, in one run. A LEAF run
// begins by restarting the Lens, so the record card a session leaves cannot be
// pressed by a run started afterwards: this scenario is alive from the setup
// card to the second session's "Look straight along the bed.".
//
// 1. The setup and the safety screens, as otohome-film-setup-safety presses
//    them, from an empty store.
// 2. It waits while the first session is done with the preview's camera as the
//    head. It presses nothing and plants nothing: the head is moved from
//    outside.
// 3. When the record card is up it leaves it RECORD_CARD_MS, long enough for
//    one recording to be stopped on it and the next started, then presses
//    "Skip ahead" to the day's next session, "None of these" on each safety
//    screen, and "No" to the lying-flat question where it is asked (it is not
//    asked twice in a day).
//
// It ends there, and the Lens goes on by itself, carrying whatever guide the
// first session's record gave it. Only the first step may clear anything.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { lastSession } from "../Logic/Memory";
import { Flow } from "../Flow";
import { Report, findFlow } from "./UiRunner";
import { leafStatusOff, openOnSetup, pressAtPace, pressSetupAndSafety } from "./FilmCommon";

const TAG = "[otohome-leaf] film next-session";
const SKIP = "Skip ahead to ";
const POLL_MS = 250;
/** The first session is the head's to do, at its own length. */
const SESSION_WAIT_S = 900;
/** The record card alone: one recording ends on it and the next begins on it. */
const RECORD_CARD_MS = 26000;

function skipLabel(flow: Flow): string {
  const labels = flow.cardsNow.buttonLabels;
  for (let i = 0; i < labels.length; i += 1) {
    if (labels[i].indexOf(SKIP) === 0) {
      return labels[i];
    }
  }
  return "";
}

@component
export class FilmNextSession extends Scenario {
  async run(): Promise<void> {
    const flow = findFlow();
    const report = new Report(TAG);
    leafStatusOff();
    openOnSetup(TAG, flow);
    if (!(await pressSetupAndSafety(TAG, flow, report))) {
      return;
    }

    print(TAG + ": waiting for the first session to be done by the head");
    const until = getTime() + SESSION_WAIT_S;
    while (!(flow.stageNow === "record" && skipLabel(flow) !== "")) {
      if (flow.stageNow === "stopped" || flow.stageNow === "stopped-safety" || getTime() > until) {
        print(TAG + ": no record card (stage=" + flow.stageNow + "), so nothing more is pressed");
        return;
      }
      await sleep(POLL_MS);
    }
    const skip = skipLabel(flow);
    const last = lastSession(flow.storeNow.current);
    print(
      TAG + ": the record card is up, " + JSON.stringify(skip) + ", guide for the next session=" +
        (last === null || last.guideStep === 0
          ? "none"
          : "step " + last.guideStep + " at " + last.guideDeg + " deg"),
    );
    await sleep(RECORD_CARD_MS);

    if (!(await pressAtPace(TAG, flow, "record", skip, report))) {
      return;
    }
    if (!(await pressAtPace(TAG, flow, "safety-1", "None of these", report))) {
      return;
    }
    if (!(await pressAtPace(TAG, flow, "safety-2", "None of these", report))) {
      return;
    }
    if (flow.cardsNow.shownId === "flat-question") {
      if (!(await pressAtPace(TAG, flow, "flat-question", "No", report))) {
        return;
      }
    }
    print(
      TAG + ": done, stage=" + flow.stageNow +
        " line=" + JSON.stringify(flow.sessionNow.getLine()),
    );
  }
}
