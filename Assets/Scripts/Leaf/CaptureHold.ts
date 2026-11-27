// Not generated. A frame of a scenario, held still so it can be photographed.
//
// The replay's clock stops at FREEZE_AT_S and the frame stands still, so a
// screenshot of the preview does not have to be timed against a running count.
// This asserts nothing: it is a camera, not a test. It holds the frame for
// longer than an MCP call lasts on purpose, so the call that starts it can time
// out at the transport while the frame is still there to be captured.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { C1_HEAD_AWARE } from "./OtohomeControlSet";
import { REPLAY_SPEED, findSession } from "./ScenarioRunner";

/** Step 2's hold, twelve seconds in: the ring up and to the right, twelve grains. */
const FREEZE_AT_S = 22;
const HOLD_MS = 150000;

@component
export class CaptureHold extends Scenario {
  async run(): Promise<void> {
    const session = findSession();
    await sleep(1000);
    session.startReplaySession(
      C1_HEAD_AWARE.keyframes,
      0,
      C1_HEAD_AWARE.side,
      1,
      true,
      REPLAY_SPEED,
      FREEZE_AT_S,
    );
    while (!session.isFrozen()) {
      await sleep(100);
    }
    print(
      "[otohome-leaf] capture frozen at session_s=" +
        session.getSessionTimeS().toFixed(2) +
        " state=" +
        session.getState(),
    );
    await sleep(HOLD_MS);
  }
}
