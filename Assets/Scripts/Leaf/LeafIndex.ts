// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// Every path scenario of the control set, in both modes, and the hand-written
// scenarios that hold a frame for a screenshot. C8 (the safety check), C9 (the
// next session) and C10 (my recorded session) are not path scenarios and are not
// here.

import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { OtohomeC1HeadAwareScenario } from "./Scenarios/OtohomeC1HeadAwareScenario";
import { OtohomeC1TimerOnlyScenario } from "./Scenarios/OtohomeC1TimerOnlyScenario";
import { OtohomeC1bHeadAwareScenario } from "./Scenarios/OtohomeC1bHeadAwareScenario";
import { OtohomeC1bTimerOnlyScenario } from "./Scenarios/OtohomeC1bTimerOnlyScenario";
import { OtohomeC2HeadAwareScenario } from "./Scenarios/OtohomeC2HeadAwareScenario";
import { OtohomeC2TimerOnlyScenario } from "./Scenarios/OtohomeC2TimerOnlyScenario";
import { OtohomeC3HeadAwareScenario } from "./Scenarios/OtohomeC3HeadAwareScenario";
import { OtohomeC3TimerOnlyScenario } from "./Scenarios/OtohomeC3TimerOnlyScenario";
import { OtohomeC4HeadAwareScenario } from "./Scenarios/OtohomeC4HeadAwareScenario";
import { OtohomeC4TimerOnlyScenario } from "./Scenarios/OtohomeC4TimerOnlyScenario";
import { OtohomeC5HeadAwareScenario } from "./Scenarios/OtohomeC5HeadAwareScenario";
import { OtohomeC5TimerOnlyScenario } from "./Scenarios/OtohomeC5TimerOnlyScenario";
import { OtohomeC6aHeadAwareScenario } from "./Scenarios/OtohomeC6aHeadAwareScenario";
import { OtohomeC6aTimerOnlyScenario } from "./Scenarios/OtohomeC6aTimerOnlyScenario";
import { OtohomeC6bHeadAwareScenario } from "./Scenarios/OtohomeC6bHeadAwareScenario";
import { OtohomeC6bTimerOnlyScenario } from "./Scenarios/OtohomeC6bTimerOnlyScenario";
import { OtohomeC6cHeadAwareScenario } from "./Scenarios/OtohomeC6cHeadAwareScenario";
import { OtohomeC6cTimerOnlyScenario } from "./Scenarios/OtohomeC6cTimerOnlyScenario";
import { OtohomeC7HeadAwareScenario } from "./Scenarios/OtohomeC7HeadAwareScenario";
import { OtohomeC7TimerOnlyScenario } from "./Scenarios/OtohomeC7TimerOnlyScenario";
import { CaptureHold } from "./CaptureHold";

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {
      id: "otohome-c1-head-aware",
      typename: OtohomeC1HeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c1-timer-only",
      typename: OtohomeC1TimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c1b-head-aware",
      typename: OtohomeC1bHeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c1b-timer-only",
      typename: OtohomeC1bTimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c2-head-aware",
      typename: OtohomeC2HeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c2-timer-only",
      typename: OtohomeC2TimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c3-head-aware",
      typename: OtohomeC3HeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c3-timer-only",
      typename: OtohomeC3TimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c4-head-aware",
      typename: OtohomeC4HeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c4-timer-only",
      typename: OtohomeC4TimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c5-head-aware",
      typename: OtohomeC5HeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c5-timer-only",
      typename: OtohomeC5TimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c6a-head-aware",
      typename: OtohomeC6aHeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c6a-timer-only",
      typename: OtohomeC6aTimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c6b-head-aware",
      typename: OtohomeC6bHeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c6b-timer-only",
      typename: OtohomeC6bTimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c6c-head-aware",
      typename: OtohomeC6cHeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c6c-timer-only",
      typename: OtohomeC6cTimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-c7-head-aware",
      typename: OtohomeC7HeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c7-timer-only",
      typename: OtohomeC7TimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-capture-hold",
      typename: CaptureHold.getTypeName(),
    },
  ];
}
