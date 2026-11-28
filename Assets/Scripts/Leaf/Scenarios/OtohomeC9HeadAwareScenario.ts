// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// C9, head-aware: Next session after C5: the step that drifted most carries the extra guide.
// Session 1 replays C5; the guide expected in session 2 is step 3 at 30 degrees.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C9_HEAD_AWARE } from "../OtohomeControlSet";
import { runNextSessionScenario } from "../UiRunner";

@component
export class OtohomeC9HeadAwareScenario extends Scenario {
  async run(): Promise<void> {
    await runNextSessionScenario(C9_HEAD_AWARE);
  }
}
