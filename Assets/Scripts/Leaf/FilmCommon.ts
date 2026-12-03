// Shared by the otohome-film-* scenarios. They are tools for filming the demo
// video, not tests: they press the flow at a person's pace, assert nothing, and
// are never counted in the results files.
//
// The buttons are pressed through LEAF's own interactor, by UiRunner's pinch,
// which is the path a far-field pinch takes on the glasses.
//
// A LEAF run always begins by restarting the Lens, before the scenario's first
// line. So a filming scenario cannot be started on a card an earlier run left
// up: whatever has to be on camera in one piece is inside one run, and the
// recorder outside Lens Studio is started and stopped on the lines these
// scenarios print.

import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Flow } from "../Flow";
import { Report, pinch } from "./UiRunner";

/** How long a card is left up before its button is pressed: a person reading it. */
export const READ_MS = 2000;

/**
 * The setup card alone before its first press. The recorder is started on the
 * scenario's first line and takes about a second to be running.
 */
export const OPENING_MS = 3000;

/** The scene object LEAF draws its status strip with, over the Lens. */
const LEAF_STATUS_OBJECT = "LeafDebugUICamera";

/**
 * LEAF's status strip off, so it is not in the picture. Its logger makes the
 * strip the first time it writes to the screen; where a run is started with
 * the log level at ERROR it is never made, and this finds nothing to do.
 */
export function leafStatusOff(): void {
  const status = findSceneObjectByName(LEAF_STATUS_OBJECT);
  if (status) {
    status.enabled = false;
  }
}

/**
 * One press at a person's pace: the card must be the one expected, it is left
 * up READ_MS, and then its button is pinched. False, with the reason printed,
 * where the card or the button is not there.
 */
export async function pressAtPace(
  tag: string,
  flow: Flow,
  cardId: string,
  label: string,
  report: Report,
): Promise<boolean> {
  if (flow.cardsNow.shownId !== cardId) {
    print(
      tag + ": expected the card " + cardId + " and found " +
        JSON.stringify(flow.cardsNow.shownId) + ", so nothing more is pressed",
    );
    return false;
  }
  await sleep(READ_MS);
  if (!(await pinch(flow, label, report))) {
    print(tag + ": no button " + JSON.stringify(label) + " on " + cardId + ", so nothing more is pressed");
    return false;
  }
  print(tag + ": pressed " + JSON.stringify(label) + " on " + cardId);
  return true;
}

/** Each press from the setup to the calibration: the card it is made on, and the button's label. */
const SETUP_AND_SAFETY: string[][] = [
  ["setup", "Right"],
  ["setup", "3"],
  ["setup", "Start"],
  ["safety-1", "None of these"],
  ["safety-2", "None of these"],
  ["flat-question", "No"],
];

/**
 * The first step, and the only one that may clear anything. Where the Lens is
 * already on the setup card of an empty store, as it is when it has just been
 * started on one, nothing is cleared and nothing is begun again. Otherwise the
 * memory is forgotten and the flow begun, once. Its line is the one the
 * recorder is started on.
 */
export function openOnSetup(tag: string, flow: Flow): void {
  const memory = flow.storeNow.current;
  const fresh =
    flow.stageNow === "setup" &&
    flow.cardsNow.shownId === "setup" &&
    !memory.setupDone &&
    memory.days.length === 0;
  if (!fresh) {
    flow.forgetForScenario(flow.dayNowForTest);
    flow.begin();
  }
  print(
    tag + ": " +
      (fresh
        ? "the Lens was already on the setup card of an empty store, nothing cleared"
        : "the memory forgotten and the flow begun") +
      ", card=" + flow.cardsNow.shownId +
      " marked=" + JSON.stringify(flow.cardsNow.setupNow),
  );
}

/**
 * The real flow from the setup card: Right, 3 and Start; the first safety
 * screen, "None of these"; the second, "None of these"; the lying-flat
 * question, "No". It ends on "Look straight along the bed.", and the Lens goes
 * on by itself: the calibration measures the bed frame off the preview's
 * camera, and the session that starts runs with that camera as the head.
 */
export async function pressSetupAndSafety(tag: string, flow: Flow, report: Report): Promise<boolean> {
  await sleep(OPENING_MS);
  for (let i = 0; i < SETUP_AND_SAFETY.length; i += 1) {
    if (!(await pressAtPace(tag, flow, SETUP_AND_SAFETY[i][0], SETUP_AND_SAFETY[i][1], report))) {
      return false;
    }
  }
  print(
    tag + ": setup and safety done, stage=" + flow.stageNow +
      " line=" + JSON.stringify(flow.sessionNow.getLine()) +
      " ear=" + flow.storeNow.current.ear +
      " sessions_a_day=" + flow.storeNow.current.sessionsADay,
  );
  return true;
}
