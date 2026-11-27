// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C3, head-aware: Step 2 inside the cone (6 degrees off) but circling at 20 degrees per second for 40 s; then still.
// 182.367 s of planted path, played at the replay speed in ScenarioRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C3_HEAD_AWARE } from "../OtohomeControlSet";
import { runControlSetScenario } from "../ScenarioRunner";

@component
export class OtohomeC3HeadAwareScenario extends Scenario {
  async run(): Promise<void> {
    await runControlSetScenario(C3_HEAD_AWARE);
  }
}
