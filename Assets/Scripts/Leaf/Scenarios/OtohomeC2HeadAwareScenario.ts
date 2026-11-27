// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C2, head-aware: Step 4 rolled 25 degrees short (the published mean signed error), still, 60 s; then corrected.
// 205.3378 s of planted path, played at the replay speed in ScenarioRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C2_HEAD_AWARE } from "../OtohomeControlSet";
import { runControlSetScenario } from "../ScenarioRunner";

@component
export class OtohomeC2HeadAwareScenario extends Scenario {
  async run(): Promise<void> {
    await runControlSetScenario(C2_HEAD_AWARE);
  }
}
