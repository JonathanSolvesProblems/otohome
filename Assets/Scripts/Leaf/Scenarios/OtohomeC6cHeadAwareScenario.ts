// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C6c, head-aware: Step 4 on target at 19 degrees off, eases out to 22 for 10 s (inside the 3 degree margin), back to 19.
// 111.6844 s of planted path, played at the replay speed in ScenarioRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C6C_HEAD_AWARE } from "../OtohomeControlSet";
import { runControlSetScenario } from "../ScenarioRunner";

@component
export class OtohomeC6cHeadAwareScenario extends Scenario {
  async run(): Promise<void> {
    await runControlSetScenario(C6C_HEAD_AWARE);
  }
}
