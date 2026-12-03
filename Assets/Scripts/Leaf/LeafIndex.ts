// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.
//
// Every path scenario of the control set, in both modes; C8 (the safety stop)
// and C9 (the next session's extra guide); and the hand-written scenarios, which
// are the tests beyond the control set, the ones that hold a frame for a
// screenshot and the ones that press the flow for the demo video's footage.
// C10 (my recorded session) is not here: there is no
// results/session/*-headpath/replay.json to build it from yet.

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
import { OtohomeC8SafetyScenario } from "./Scenarios/OtohomeC8SafetyScenario";
import { OtohomeC9HeadAwareScenario } from "./Scenarios/OtohomeC9HeadAwareScenario";
import { OtohomeC9TimerOnlyScenario } from "./Scenarios/OtohomeC9TimerOnlyScenario";
import { StopControlScenario } from "./StopControlScenario";
import { SafetyTwoYesScenario } from "./SafetyTwoYesScenario";
import { FlatYesScenario } from "./FlatYesScenario";
import { DoublePinchScenario } from "./DoublePinchScenario";
import { ClinicianSetupScenario } from "./ClinicianSetupScenario";
import { CalibrationScenario } from "./CalibrationScenario";
import { ProgrammeDay1Scenario } from "./ProgrammeDay1Scenario";
import { ProgrammeDay2YesScenario } from "./ProgrammeDay2YesScenario";
import { ProgrammeDay2NoScenario } from "./ProgrammeDay2NoScenario";
import { ProgrammeDay8Scenario } from "./ProgrammeDay8Scenario";
import { ProgrammeDoublePinchScenario } from "./ProgrammeDoublePinchScenario";
import { ProgrammeDay3FlatStopScenario } from "./ProgrammeDay3FlatStopScenario";
import { CaptureHold } from "./CaptureHold";
import { CaptureCeiling } from "./CaptureCeiling";
import { CaptureFloor } from "./CaptureFloor";
import { CaptureDone } from "./CaptureDone";
import { CaptureEdge } from "./CaptureEdge";
import { CaptureReplayStep4 } from "./CaptureReplayStep4";
import { CaptureSafetyScreen } from "./CaptureSafetyScreen";
import { CaptureSetup } from "./CaptureSetup";
import { CaptureRecord } from "./CaptureRecord";
import { CaptureStopControl } from "./CaptureStopControl";
import { CaptureNextSessionGuide } from "./CaptureNextSessionGuide";
import { CaptureDayWithoutSpinning } from "./CaptureDayWithoutSpinning";
import { CaptureSessionsEnd } from "./CaptureSessionsEnd";
import { CaptureWeek } from "./CaptureWeek";
import { CaptureCountWaits } from "./CaptureCountWaits";
import { FilmSetupSafety } from "./FilmSetupSafety";
import { FilmNextSession } from "./FilmNextSession";
import { FilmProgrammeEnd } from "./FilmProgrammeEnd";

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
      id: "otohome-c8-ui",
      typename: OtohomeC8SafetyScenario.getTypeName(),
    },
    {
      id: "otohome-c9-head-aware",
      typename: OtohomeC9HeadAwareScenario.getTypeName(),
    },
    {
      id: "otohome-c9-timer-only",
      typename: OtohomeC9TimerOnlyScenario.getTypeName(),
    },
    {
      id: "otohome-stop-control",
      typename: StopControlScenario.getTypeName(),
    },
    {
      id: "otohome-safety-2-yes",
      typename: SafetyTwoYesScenario.getTypeName(),
    },
    {
      id: "otohome-flat-yes",
      typename: FlatYesScenario.getTypeName(),
    },
    {
      id: "otohome-double-pinch",
      typename: DoublePinchScenario.getTypeName(),
    },
    {
      id: "otohome-clinician-setup",
      typename: ClinicianSetupScenario.getTypeName(),
    },
    {
      id: "otohome-calibration",
      typename: CalibrationScenario.getTypeName(),
    },
    {
      id: "otohome-day-1",
      typename: ProgrammeDay1Scenario.getTypeName(),
    },
    {
      id: "otohome-day-2-yes",
      typename: ProgrammeDay2YesScenario.getTypeName(),
    },
    {
      id: "otohome-day-2-no",
      typename: ProgrammeDay2NoScenario.getTypeName(),
    },
    {
      id: "otohome-day-8",
      typename: ProgrammeDay8Scenario.getTypeName(),
    },
    {
      id: "otohome-day-2-double-pinch",
      typename: ProgrammeDoublePinchScenario.getTypeName(),
    },
    {
      id: "otohome-day-3-flat-stop",
      typename: ProgrammeDay3FlatStopScenario.getTypeName(),
    },
    {
      id: "otohome-capture-hold",
      typename: CaptureHold.getTypeName(),
    },
    {
      id: "otohome-capture-ceiling",
      typename: CaptureCeiling.getTypeName(),
    },
    {
      id: "otohome-capture-floor",
      typename: CaptureFloor.getTypeName(),
    },
    {
      id: "otohome-capture-done",
      typename: CaptureDone.getTypeName(),
    },
    {
      id: "otohome-capture-edge",
      typename: CaptureEdge.getTypeName(),
    },
    {
      id: "otohome-capture-replay-step-4",
      typename: CaptureReplayStep4.getTypeName(),
    },
    {
      id: "otohome-capture-safety-screen",
      typename: CaptureSafetyScreen.getTypeName(),
    },
    {
      id: "otohome-capture-setup",
      typename: CaptureSetup.getTypeName(),
    },
    {
      id: "otohome-capture-record",
      typename: CaptureRecord.getTypeName(),
    },
    {
      id: "otohome-capture-stop-control",
      typename: CaptureStopControl.getTypeName(),
    },
    {
      id: "otohome-capture-next-session-guide",
      typename: CaptureNextSessionGuide.getTypeName(),
    },
    {
      id: "otohome-capture-day-without-spinning",
      typename: CaptureDayWithoutSpinning.getTypeName(),
    },
    {
      id: "otohome-capture-sessions-end",
      typename: CaptureSessionsEnd.getTypeName(),
    },
    {
      id: "otohome-capture-week",
      typename: CaptureWeek.getTypeName(),
    },
    {
      id: "otohome-capture-count-waits",
      typename: CaptureCountWaits.getTypeName(),
    },
    {
      id: "otohome-film-setup-safety",
      typename: FilmSetupSafety.getTypeName(),
    },
    {
      id: "otohome-film-next-session",
      typename: FilmNextSession.getTypeName(),
    },
    {
      id: "otohome-film-programme-end",
      typename: FilmProgrammeEnd.getTypeName(),
    },
  ];
}
