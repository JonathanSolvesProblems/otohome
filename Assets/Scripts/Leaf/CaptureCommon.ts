// Shared by the capture scenarios beside this file. Not generated, and not
// tests: they hold one frame still so it can be photographed for the project
// page. Each one asserts nothing. The replay's clock stops at `freezeAtS` and
// the frame stands still, so a screenshot does not have to be timed against a
// running count, and each holds for longer than an MCP call lasts on purpose.
//
// Every frame here is a real run of the Lens: the memory is cleared and the
// clinician setup written, then the safety screens and the lying-flat question
// are answered by the same SIK pinch a person uses, the bed frame is measured
// by the same calibration, and only then is the planted path replayed. Nothing
// is staged by a fixture and nothing skips the flow.

import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { SIK } from "SpectaclesInteractionKit.lspkg/SIK";
import { findSession } from "./ScenarioRunner";
import { Report, answerTheScreens, findFlow } from "./UiRunner";

export const HOLD_MS = 150000;
export const SCENARIO_DAY = 1000;

/** Slow enough that the frozen frame is reached without overshooting it. */
export const CAPTURE_SPEED = 8;

/**
 * Where the card captures face: 50 degrees to the left of the bed's long axis,
 * which in the preview's Sunlit Room is a plain wall with a door at its edge.
 * Straight ahead in that room are two framed prints, and a card's lines read
 * less cleanly across them. A card is placed in front of wherever the person
 * is facing when it appears, so facing a calmer wall is all it takes: the
 * preview's camera is turned there before a card capture is run.
 */
export const CARD_FACING_DEG = -50;

/**
 * A session that drifts 30 degrees in the middle of step 4's hold, built the
 * way the control set builds its paths: every move at 60 degrees per second,
 * one second sitting still at the start, the drift 30 degrees from the target
 * along the elevation (step 4 is azimuth -90, elevation -45). It is a capture
 * path, not a control-set path: nothing is measured against it.
 *
 * It sits up facing CARD_FACING_DEG, not straight along the bed. Step 5 only
 * asks that the head is level (control set C1b sits up over the side of the
 * bed), and the record card that follows is placed from the head's last pose,
 * so this is what puts that card in front of the plain wall.
 */
export const DRIFT_AT_4: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.9299, 108.879, 41.644],
  [41.9299, 108.879, 41.644],
  [43.4298, -108.879, 41.644],
  [75.4298, -108.879, 41.644],
  [76.901, -90.0, -45.0],
  [91.901, -90.0, -45.0],
  [92.401, -90.0, -75.0],
  [97.401, -90.0, -75.0],
  [97.901, -90.0, -45.0],
  [117.901, -90.0, -45.0],
  [118.854, CARD_FACING_DEG, 0.0],
  [150.854, CARD_FACING_DEG, 0.0],
];

/**
 * A session whose face turns off the ring in the middle of position 2's hold
 * and stays off, for the frame in which the count waits. Built the way the
 * control set builds its paths: one second sitting still, every move at 60
 * degrees per second. The head is on step 2's ring (azimuth 108.9, elevation
 * 41.6) for 15 s, then turns 23.3 degrees down and to the left, which is just
 * past the 20 degree tolerance and its 3 degree margin. That is as near as a
 * face can be and still be off the ring, and the direction is the one that
 * leaves the ring's centre just inside the upper right corner of the display
 * (16.2 degrees to the side, 18.3 up), so as much of the dimmed ring and its
 * grains is in the view as the Moved state ever shows. It is a capture path,
 * not a control-set path: nothing is measured against it.
 */
export const MOVED_AT_2: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.9299, 108.879, 41.644],
  [24.9299, 108.879, 41.644],
  [25.319, 88.45, 25.5],
  [60.0, 88.45, 25.5],
];

/**
 * The object LEAF draws its status line with: a strip across the top of the
 * view with the scenario's last log line in it. It is LEAF's own, made the
 * first time LEAF logs to the screen, which is before any scenario's body runs.
 */
const LEAF_STATUS_OBJECT = "LeafDebugUICamera";

/**
 * Hold the frozen frame for a screenshot, with the Interaction Kit's cursor
 * hidden only for this: it still has to work for a press on a button before
 * and after the hold, in the preview and on the glasses, so it is hidden here
 * and shown again once the hold ends rather than disabled for good. LEAF's
 * status line goes the same way: it is not part of the Lens, so it is off for
 * the hold and back on after it, where the verdict is written.
 */
export async function holdFrame(): Promise<void> {
  const cursors = SIK.CursorController.getAllCursors();
  for (let i = 0; i < cursors.length; i += 1) {
    cursors[i].hide(0);
  }
  const status = findSceneObjectByName(LEAF_STATUS_OBJECT);
  if (status) {
    status.enabled = false;
  }
  await sleep(HOLD_MS);
  if (status) {
    status.enabled = true;
  }
  for (let i = 0; i < cursors.length; i += 1) {
    cursors[i].show(0);
  }
}

/**
 * Where the Lens's camera is pointing, as the yaw and the pitch the Preview
 * panel's own camera takes, in degrees: yaw to the right, pitch up.
 *
 * A replay turns the Lens's camera to the planted head's direction, but the
 * room in the preview is drawn from the preview's own camera, which a replay
 * does not move. Left alone it shows the wall straight ahead behind a ring that
 * is overhead or down by the floor. So a held frame says where the head is
 * looking, and whoever photographs it turns the preview's camera there first,
 * which puts the ceiling behind the ring that is on the ceiling.
 */
export function viewAngles(): string {
  const rotation = findFlow().cameraObjectNow.getTransform().getWorldRotation();
  const forward = rotation.multiplyVec3(new vec3(0, 0, -1));
  const yaw = (Math.atan2(forward.x, -forward.z) * 180) / Math.PI;
  const pitch = (Math.asin(Math.max(-1, Math.min(1, forward.y))) * 180) / Math.PI;
  return "view_yaw=" + yaw.toFixed(3) + " view_pitch=" + pitch.toFixed(3);
}

export function say(what: string, atS: number): void {
  const session = findSession();
  print(
    "[otohome-leaf] capture " +
      what +
      " frozen at session_s=" +
      session.getSessionTimeS().toFixed(2) +
      " asked " +
      atS.toFixed(2) +
      " step=" +
      session.shownStep() +
      " state=" +
      session.getState() +
      ' line="' +
      session.getLine() +
      '" trail=' +
      (session.isTrailShown() ? "on lowest_cm=" + session.trailLowestCm().toFixed(2) : "off") +
      " grains=" +
      session.grainsShown() +
      " faintest=" +
      session.faintestGrain().toFixed(2) +
      " " +
      viewAngles(),
  );
}

/**
 * Freeze a replay at one session time and hold the frame, through the whole
 * flow: the safety screens and the lying-flat question are answered with a
 * pinch, the calibration measures the bed frame, and the session that starts
 * after it is the planted path.
 */
export async function freezeAt(
  what: string,
  keyframes: readonly (readonly number[])[],
  side: string,
  atS: number,
): Promise<void> {
  const flow = findFlow();
  const session = findSession();
  const report = new Report("[otohome-leaf] capture " + what);
  await sleep(1000);
  flow.restartForScenario(side, 3, SCENARIO_DAY);
  await sleep(400);
  flow.useReplayForNextSession(keyframes, CAPTURE_SPEED, atS, true);
  await answerTheScreens(flow, report, "capture " + what);
  while (!session.isFrozen()) {
    await sleep(100);
  }
  say(what, atS);
  await holdFrame();
}
