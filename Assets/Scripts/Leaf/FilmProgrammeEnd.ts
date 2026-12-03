// A tool for filming, not a test: it presses the flow at a person's pace for
// the demo video's footage. The shared parts are in FilmCommon.ts and
// CaptureProgramme.ts.
//
// The end of the programme, in one run, of which only the last part is filmed.
//
// Before the recorder starts it reaches the second morning the way the
// captures of these cards do: the first day's three sessions are done (quick
// ones, on 27 November, so the end card's date reads as the spec's own example
// does), and "Skip ahead to 9:00 a.m. tomorrow" is pressed. "A day without
// spinning" is then up, and it prints "ready": the recorder outside Lens
// Studio is started on that line.
//
// It leaves the question up QUESTION_MS, which is the two and a half seconds
// the recorder takes to be running and three and a half on camera, presses
// "No, not once", holds "You can stop the sessions" six seconds, and stops.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, pinch } from "./UiRunner";
import { leafStatusOff } from "./FilmCommon";
import { holding, toTheQuestion } from "./CaptureProgramme";

const TAG = "[otohome-leaf] film programme-end";
const QUESTION_MS = 6000;
const END_CARD_MS = 6000;

@component
export class FilmProgrammeEnd extends Scenario {
  async run(): Promise<void> {
    leafStatusOff();
    const flow = await toTheQuestion("film programme-end", 3, 1);
    leafStatusOff();
    if (flow === null) {
      print(TAG + ": did not reach the question, so there is nothing to film");
      return;
    }
    holding("film programme-end", flow);
    const report = new Report(TAG);
    print(TAG + ": ready, card=" + flow.cardsNow.shownId + " day=" + flow.dayNowForTest);
    await sleep(QUESTION_MS);
    if (!(await pinch(flow, "No, not once", report))) {
      print(TAG + ': no button "No, not once", so nothing more is pressed');
      return;
    }
    const card = flow.cardsNow.shownText;
    print(
      TAG + ': pressed "No, not once", card=' + flow.cardsNow.shownId +
        " body=" + JSON.stringify(card === null ? "" : card.body),
    );
    await sleep(END_CARD_MS);
    print(TAG + ": done, stage=" + flow.stageNow + " ended=" + (flow.storeNow.current.ended ? "yes" : "no"));
  }
}
