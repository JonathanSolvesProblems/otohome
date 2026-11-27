// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C6a, timer-only: Step 4 held still 19 degrees off for 35 s (tolerance 20).
// 111.5844 s of planted path, played at the replay speed in ScenarioRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C6A_TIMER_ONLY } from "../OtohomeControlSet";
import { runControlSetScenario } from "../ScenarioRunner";

@component
export class OtohomeC6aTimerOnlyScenario extends Scenario {
  async run(): Promise<void> {
    await runControlSetScenario(C6A_TIMER_ONLY);
  }
}
