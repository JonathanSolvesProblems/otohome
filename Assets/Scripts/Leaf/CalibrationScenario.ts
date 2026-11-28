// Calibration sets the bed frame, and every target of the session is turned by
// it (clinical-spec.md 4.1: +z is the face direction flattened to horizontal).
// A head that is still is not enough: someone lying back, or still reading the
// card, is just as still as someone sitting up looking down the bed, and the
// frame measured off them would turn all five rings.
//
// So the head is held still and pitched thirty degrees down, which must not be
// accepted however long it is held, and then levelled, which must be. The head
// is posed by turning the camera itself with device tracking off, the way the
// replay drives it.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, findFlow, pinch } from "./UiRunner";
import { SCENARIO_DAY } from "./CaptureCommon";

const DEG = Math.PI / 180;
const POLL_MS = 100;

/** Far enough past the 15 degree limit to be no accident, and a real posture. */
const PITCHED_DOWN_DEG = 30;

/** Longer than the settle and the still window together, several times over. */
const WAIT_S = 6;

@component
export class CalibrationScenario extends Scenario {
  async run(): Promise<void> {
    const tag = "[otohome-leaf] calibration both-modes";
    const report = new Report(tag);
    print(tag + ": the bed frame is set from a head that is still and level, and no other.");

    const flow = findFlow();
    const session = flow.sessionNow;
    await sleep(1200);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);

    if (!(await pinch(flow, "None of these", report))) {
      report.finish();
      return;
    }
    if (!(await pinch(flow, "None of these", report))) {
      report.finish();
      return;
    }
    if (flow.cardsNow.shownId === "flat-question" && !(await pinch(flow, "No", report))) {
      report.finish();
      return;
    }

    // The flow is now at calibration, which is where the head is read.
    if (!(await waitFor(() => flow.stageNow === "calibrate", 4000))) {
      report.check(false, "the flow reached calibration, stage = " + flow.stageNow);
      report.finish();
      return;
    }
    report.is(session.getLine(), "Look straight along the bed.", "the one line is up");

    // Device tracking goes off so the camera stays where it is put, which is
    // what the replay does to drive the head.
    const camera = flow.cameraObjectNow;
    const tracking = camera.getComponent("Component.DeviceTracking");
    const hadTracking = tracking !== null && tracking !== undefined;
    if (hadTracking) {
      tracking.enabled = false;
    }
    report.check(hadTracking, "the camera has device tracking to turn off");

    // Still, and thirty degrees down. Not a head looking along the bed.
    pose(camera, -PITCHED_DOWN_DEG);
    await sleep(WAIT_S * 1000);
    report.is(
      flow.stageNow,
      "calibrate",
      "a head held still but " + PITCHED_DOWN_DEG + " degrees down is not the bed frame",
    );
    report.is(session.getLine(), "Look straight along the bed.", "and the same line is still up");
    report.check(!session.isRunning(), "no session has begun");
    report.check(!session.ringVisible(), "and no ring");

    // Levelled, and still: that is the frame.
    pose(camera, 0);
    const accepted = await waitFor(() => flow.stageNow === "run", 10000);
    report.check(accepted, "level and still, the frame is set: stage = " + flow.stageNow);
    if (accepted) {
      report.is(session.whichCalibration(), "look-along-bed", "and it is the measured frame");
      report.check(session.isRunning(), "the session begins on it");
    }

    // Leave the camera as it was found.
    session.stop();
    if (hadTracking) {
      tracking.enabled = true;
    }
    report.finish();
  }
}

/** Point the camera `downDeg` below the horizon, with no yaw and no roll. */
function pose(camera: SceneObject, pitchDeg: number): void {
  camera.getTransform().setWorldRotation(quat.angleAxis(pitchDeg * DEG, new vec3(1, 0, 0)));
}

async function waitFor(ready: () => boolean, withinMs: number): Promise<boolean> {
  const until = getTime() + withinMs / 1000;
  while (getTime() < until) {
    if (ready()) {
      return true;
    }
    await sleep(POLL_MS);
  }
  return ready();
}
