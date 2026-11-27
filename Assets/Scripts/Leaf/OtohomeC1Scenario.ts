// C1: the correct path, every step at its target and still. About 2 minutes 25,
// because the Lens runs in real time.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { C1 } from "./OtohomeControlSet";
import { runControlSetScenario } from "./ScenarioRunner";

@component
export class OtohomeC1Scenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500);
    await runControlSetScenario(C1, 180);
  }
}
