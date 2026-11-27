// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C4, head-aware: Step 2 held still 35 degrees off for 45 s.
// 54.3465 s of planted path, played at the replay speed in ScenarioRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C4_HEAD_AWARE } from "../OtohomeControlSet";
import { runControlSetScenario } from "../ScenarioRunner";

@component
export class OtohomeC4HeadAwareScenario extends Scenario {
  async run(): Promise<void> {
    await runControlSetScenario(C4_HEAD_AWARE);
  }
}
