// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C5, head-aware: Step 3 on target 15 s, 30 degrees off for 5 s, back on target.
// 151.401 s of planted path, played at the replay speed in ScenarioRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C5_HEAD_AWARE } from "../OtohomeControlSet";
import { runControlSetScenario } from "../ScenarioRunner";

@component
export class OtohomeC5HeadAwareScenario extends Scenario {
  async run(): Promise<void> {
    await runControlSetScenario(C5_HEAD_AWARE);
  }
}
