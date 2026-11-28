// The clinician setup, which the Lens asks for once and never chooses for
// anyone: the ear being treated and the sessions a day. Both come from the
// person who made the diagnosis (clinical-spec.md Part 2, "Once, at setup with
// the clinician"), and both have to reach the session: the left ear's targets
// are not the right ear's, and two a day is not three.
//
// Left ear and two a day are chosen here because they are both the settings
// the Lens does not default to.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { stepsFromRows } from "../Logic/HoldRule";
import { stepRowsForSide } from "../Logic/Targets";
import { C7_HEAD_AWARE } from "./OtohomeControlSet";
import { Report, answerTheScreens, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";

/** Fast enough that the whole left-ear session fits inside one call. */
const SPEED = 12;
const CLOSING_TAIL_S = 4;
const POLL_MS = 100;

@component
export class ClinicianSetupScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] clinician-setup both-modes";
    const report = new Report(tag);
    print(tag + ": the ear and the sessions a day the clinician set are the ones the Lens uses.");

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.forgetForScenario(SCENARIO_DAY);
    flow.begin();
    await sleep(400);

    report.is(flow.cardsNow.shownId, "setup", "a Lens with no memory opens on the setup card");
    const labels = flow.cardsNow.buttonLabels;
    report.check(
      labels.indexOf("Left") >= 0 && labels.indexOf("Right") >= 0,
      "the ear row offers both ears: " + JSON.stringify(labels),
    );
    report.check(
      labels.indexOf("2") >= 0 && labels.indexOf("3") >= 0 && labels.indexOf("4") >= 0,
      "and the sessions row two, three and four",
    );

    if (!(await pinch(flow, "Left", report))) {
      report.finish();
      return;
    }
    if (!(await pinch(flow, "2", report))) {
      report.finish();
      return;
    }
    if (!(await pinch(flow, "Start", report))) {
      report.finish();
      return;
    }
    report.is(flow.storeNow.current.ear, "left", "the ear the clinician set was kept");
    report.is(
      String(flow.storeNow.current.sessionsADay),
      "2",
      "and the sessions a day",
    );
    report.is(flow.cardsNow.shownId, "safety-1", "Start opens the session on the safety check");

    // The session itself: the left ear's planted path, through the real flow.
    flow.useReplayForNextSession(C7_HEAD_AWARE.keyframes, SPEED, C7_HEAD_AWARE.endS + CLOSING_TAIL_S, true);
    if (!(await answerTheScreens(flow, report, "the session"))) {
      report.finish();
      return;
    }

    report.is(session.sideNow(), "left", "the session is running the left ear");
    const want = stepsFromRows(stepRowsForSide("left")).map((s) => [
      s.faceDir[0],
      s.faceDir[1],
      s.faceDir[2],
    ]);
    report.is(
      JSON.stringify(session.stepTargets()),
      JSON.stringify(want),
      "and the targets it is guiding to are the left ear's own, from epley-targets.json",
    );
    const other = stepsFromRows(stepRowsForSide("right")).map((s) => [
      s.faceDir[0],
      s.faceDir[1],
      s.faceDir[2],
    ]);
    report.check(
      JSON.stringify(want) !== JSON.stringify(other),
      "which are not the right ear's, so the check means something",
    );

    const until = getTime() + (C7_HEAD_AWARE.endS + CLOSING_TAIL_S) / SPEED + 20;
    while (getTime() < until && flow.stageNow !== "record") {
      await sleep(POLL_MS);
    }
    report.is(flow.stageNow, "record", "the session ran to the record card");

    const rows = flow.recordRowsNow;
    report.check(rows.length === 3, "the record carries its three rows");
    if (rows.length === 3) {
      report.is(
        rows[0].value,
        "Session 1 of 2 today",
        "the first of the two sessions the clinician set",
      );
      report.is(rows[2].value, "5:00 p.m.", "and the next one is the second of two, not of three");
    }

    report.finish();
  }
}
