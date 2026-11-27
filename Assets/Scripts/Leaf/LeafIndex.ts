// The LEAF scenarios this Lens registers. C3 to C10 of devpost/control-set.json,
// and the timer-only ablation of every scenario, are not here yet.

import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { OtohomeC1Scenario } from "./OtohomeC1Scenario";
import { OtohomeC2Scenario } from "./OtohomeC2Scenario";

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {
      id: "otohome-c1-correct-path",
      typename: OtohomeC1Scenario.getTypeName(),
    },
    {
      id: "otohome-c2-step4-25-degrees-short",
      typename: OtohomeC2Scenario.getTypeName(),
    },
  ];
}
