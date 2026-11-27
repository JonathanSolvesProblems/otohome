// C2: step 4 rolled 25 degrees short, the published mean signed error, held
// still for 60 s and then corrected. The count must not start while the head is
// still but off target. About 3 minutes 30.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { C2 } from "./OtohomeControlSet";
import { runControlSetScenario } from "./ScenarioRunner";

@component
export class OtohomeC2Scenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500);
    await runControlSetScenario(C2, 250);
  }
}
