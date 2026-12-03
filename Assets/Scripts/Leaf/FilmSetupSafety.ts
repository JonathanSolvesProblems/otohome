// A tool for filming, not a test: it presses the flow at a person's pace for
// the demo video's footage. The shared parts are in FilmCommon.ts.
//
// The real flow from an empty store: the clinician setup as the Lens opens on
// it, then Right, 3 and Start; the first safety screen, "None of these"; the
// second, "None of these"; the lying-flat question, "No". It ends there, on
// "Look straight along the bed.", and the Lens goes on by itself in device
// mode, with the preview's camera as the head.
//
// Only the first step may clear anything (FilmCommon.ts, openOnSetup). After
// that the scenario only waits and presses.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { Report, findFlow } from "./UiRunner";
import { leafStatusOff, openOnSetup, pressSetupAndSafety } from "./FilmCommon";

const TAG = "[otohome-leaf] film setup-safety";

@component
export class FilmSetupSafety extends Scenario {
  async run(): Promise<void> {
    const flow = findFlow();
    const report = new Report(TAG);
    leafStatusOff();
    openOnSetup(TAG, flow);
    if (await pressSetupAndSafety(TAG, flow, report)) {
      print(TAG + ": done");
    }
  }
}
