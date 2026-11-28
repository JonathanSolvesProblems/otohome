// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C8, both modes: Safety check: yes to any emergency question.
// Expected: The session stops before step 1, the urgent-care message shows, no target appears.
// What is checked is in Assets/Scripts/Leaf/UiRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C8_UI } from "../OtohomeControlSet";
import { runSafetyStopScenario } from "../UiRunner";

@component
export class OtohomeC8SafetyScenario extends Scenario {
  async run(): Promise<void> {
    await runSafetyStopScenario(C8_UI);
  }
}
