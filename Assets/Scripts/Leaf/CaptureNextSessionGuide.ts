// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, answerTheScreens, findFlow, pinch } from "./UiRunner";
import { findSession } from "./ScenarioRunner";
import { DRIFT_AT_4, SCENARIO_DAY, holdFrame, say } from "./CaptureCommon";

/**
 * Session 2 at the step that drifted last time, with the trail of grains and
 * the line "Last time you drifted here." The first session is the one the
 * record card's capture shows, whose one drift is 30 degrees at position 4, so
 * the record and the guide tell one story: the position the record names is
 * the position the next session guides. "Skip ahead" is pressed the way a
 * person presses it.
 *
 * The control set's own test of the guide is C9, which follows C5 and guides
 * position 3. That test is unchanged; only this picture follows position 4.
 */
@component
export class CaptureNextSessionGuide extends Scenario {
  async run(): Promise<void> {
    const flow = findFlow();
    const report = new Report("[otohome-leaf] capture guide");
    await sleep(1000);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);

    flow.useReplayForNextSession(DRIFT_AT_4, 12, 156, true);
    await answerTheScreens(flow, report, "capture session 1");
    while (flow.stageNow !== "record") {
      await sleep(200);
    }
    await pinch(flow, "Skip ahead to 2:00 p.m.", report);

    // Step 3 completes about 73.95 s and its ring closes over the next 1.75 s,
    // so step 4's ring is on screen from about 75.7 s. The head leaves step
    // 3's ring at 75.43 s and reaches step 4's at 76.9 s. Frozen at 76.2 s the
    // extra guide is up, the ring has faded in and the face is still 42
    // degrees off it.
    flow.useReplayForNextSession(DRIFT_AT_4, 6, 76.2, true);
    await answerTheScreens(flow, report, "capture session 2");
    const session = findSession();
    while (!session.isFrozen()) {
      await sleep(100);
    }
    const guide = session.guideNow();
    print(
      "[otohome-leaf] capture next session guide: guide=" +
        (guide === null ? "none" : "step " + guide.step + " at " + guide.drift_deg + " deg"),
    );
    say("next session guide", 76.2);
    await holdFrame();
  }
}
