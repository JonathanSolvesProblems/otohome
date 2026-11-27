// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C1, head-aware: Correct path: every step at its target, still.
// 142.401 s of planted path, played at the replay speed in ScenarioRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C1_HEAD_AWARE } from "../OtohomeControlSet";
import { runControlSetScenario } from "../ScenarioRunner";

@component
export class OtohomeC1HeadAwareScenario extends Scenario {
  async run(): Promise<void> {
    await runControlSetScenario(C1_HEAD_AWARE);
  }
}
