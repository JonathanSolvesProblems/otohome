// Shared by every generated LEAF scenario: play a planted head path from
// devpost/control-set.json through HeadPose's replay mode, then check the hold
// rule's own step log against the outcome the control set expects of that mode.
// No button is touched; the thing under test is the rule and what the session
// draws from it.
//
// The replay runs faster than real time. The session clock still advances in
// fixed steps of 1/30 s and the rule is asked once per step, so the Lens makes
// the same decisions as the Node reference at 30 frames per second, and the
// control set's windows hold whatever the preview's frame rate is. Without this
// every scenario ran in real time and the MCP call timed out before the verdict.
//
// The clock is frozen at the end of the planted path, so the Lens asks the rule
// exactly the questions the reference asked and no more: a timer-only run whose
// path has ended must not go on completing steps on a frozen head.

import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { StepLog } from "../Logic/HoldRule";
import { Session, StateMark } from "../Session";
import { ScenarioRun, StepRange } from "./OtohomeControlSet";

/** Seconds of session time per second of real time, for every scenario. */
export const REPLAY_SPEED = 6;

const LEAD_IN_MS = 1500;
const POLL_MS = 100;
/** Long enough for the last ring to close, so the log is final. */
const TAIL_MS = 700;
/** Real seconds allowed beyond the path's own length before a run is given up. */
const SLACK_S = 20;

const STATE_HOLD_STILL = "Hold still";
const STATE_COUNTING = "Counting";
const STATE_MOVED = "Moved";

export function findSession(): Session {
  const o = findSceneObjectByName("Otohome");
  if (!o) {
    throw new Error("no scene object named Otohome");
  }
  const s = o.getComponent(Session.getTypeName()) as Session;
  if (!s) {
    throw new Error("the Otohome object carries no Session component");
  }
  return s;
}

function logFor(logs: StepLog[], step: number): StepLog | null {
  for (let i = 0; i < logs.length; i += 1) {
    if (logs[i].step === step) {
      return logs[i];
    }
  }
  return null;
}

function f2(v: number | null): string {
  return v === null ? "none" : v.toFixed(2);
}

export async function runControlSetScenario(spec: ScenarioRun): Promise<void> {
  const session = findSession();
  const tag = "[otohome-leaf] " + spec.id + " " + spec.mode;
  print(tag + ": " + spec.title);
  print(
    tag +
      " path side=" +
      spec.side +
      " end_s=" +
      spec.endS.toFixed(2) +
      " speed=" +
      REPLAY_SPEED.toFixed(2) +
      " keyframes=" +
      spec.keyframes.length,
  );

  const probes: number[][] = [];
  for (let i = 0; i < spec.timerAt.length; i += 1) {
    probes.push([spec.timerAt[i].step, spec.timerAt[i].tS]);
  }
  session.setTimerProbes(probes);

  await sleep(LEAD_IN_MS);
  session.startReplaySession(
    spec.keyframes,
    0,
    spec.side,
    1,
    spec.headAware,
    REPLAY_SPEED,
    spec.endS,
  );

  const giveUpAtS = getTime() + spec.endS / REPLAY_SPEED + SLACK_S;
  while (!session.isComplete() && !session.isFrozen() && getTime() < giveUpAtS) {
    await sleep(POLL_MS);
  }
  await sleep(TAIL_MS);

  const stalls = session.getStalls();
  print(
    tag +
      " ran to session_s=" +
      session.getSessionTimeS().toFixed(2) +
      " frozen=" +
      session.isFrozen() +
      " complete=" +
      session.isComplete() +
      " capped_frames=" +
      stalls[0] +
      " capped_s=" +
      stalls[1].toFixed(2),
  );

  const logs = session.getLogs();
  const problems: string[] = [];

  // Every measurement first, one line per step, so the log carries the numbers
  // whether the run passes or fails. tests/tools/leaf-results.mjs reads these.
  for (let i = 0; i < logs.length; i += 1) {
    const log = logs[i];
    print(
      tag +
        " step " +
        log.step +
        " completed_s=" +
        f2(log.completedS) +
        " timer_s=" +
        f2(log.timerS) +
        " hold_started_s=" +
        f2(log.holdStartedS) +
        " still_off_target_s=" +
        f2(log.stillOffTargetS) +
        " moving_s=" +
        f2(log.movingS) +
        " drifts=" +
        log.drifts.length +
        " largest_drift_deg=" +
        f2(log.largestDriftDeg) +
        " error_at_complete_deg=" +
        f2(log.errorAtCompleteDeg) +
        " still_at_complete=" +
        (log.stillAtComplete === null ? "none" : String(log.stillAtComplete)),
    );
  }

  const report = (ok: boolean, text: string): void => {
    print(tag + " " + text + (ok ? "  ok" : "  FAILED"));
    if (!ok) {
      problems.push(text);
    }
  };

  const inRange = (label: string, value: number | null, r: StepRange): void => {
    report(
      value !== null && value >= r.lo && value <= r.hi,
      label + " = " + f2(value) + ", expected " + r.lo.toFixed(2) + " to " + r.hi.toFixed(2),
    );
  };

  for (let i = 0; i < spec.completes.length; i += 1) {
    const step = spec.completes[i];
    const log = logFor(logs, step);
    report(
      log !== null && log.completedS !== null,
      "step " + step + " completes = " + (log === null ? "no log" : f2(log.completedS)),
    );
  }

  for (let i = 0; i < spec.doesNotComplete.length; i += 1) {
    const step = spec.doesNotComplete[i];
    const log = logFor(logs, step);
    report(
      log === null || log.completedS === null,
      "step " + step + " must not complete, completed_s = " +
        (log === null ? "no log" : f2(log.completedS)),
    );
  }

  for (let i = 0; i < spec.completeAtS.length; i += 1) {
    const r = spec.completeAtS[i];
    const log = logFor(logs, r.step);
    inRange("step " + r.step + " complete_at_s", log === null ? null : log.completedS, r);
  }

  // The timer must still be at zero at this time, so the first frame it ran
  // comes no earlier.
  for (let i = 0; i < spec.timerZeroUntilS.length; i += 1) {
    const r = spec.timerZeroUntilS[i];
    const log = logFor(logs, r.step);
    const started = log === null ? null : log.holdStartedS;
    report(
      log !== null && (started === null || started >= r.lo),
      "step " + r.step + " timer first ran at " + f2(started) + ", must be never or at or after " +
        r.lo.toFixed(2),
    );
  }

  for (let i = 0; i < spec.stillOffTargetS.length; i += 1) {
    const r = spec.stillOffTargetS[i];
    const log = logFor(logs, r.step);
    inRange(
      "step " + r.step + " still_off_target_s",
      log === null ? null : log.stillOffTargetS,
      r,
    );
  }

  for (let i = 0; i < spec.drifts.length; i += 1) {
    const r = spec.drifts[i];
    const log = logFor(logs, r.step);
    inRange("step " + r.step + " drifts", log === null ? null : log.drifts.length, r);
  }

  for (let i = 0; i < spec.largestDriftDeg.length; i += 1) {
    const r = spec.largestDriftDeg[i];
    const log = logFor(logs, r.step);
    inRange(
      "step " + r.step + " largest_drift_deg",
      log === null ? null : log.largestDriftDeg,
      r,
    );
  }

  for (let i = 0; i < spec.errorAtCompleteDeg.length; i += 1) {
    const r = spec.errorAtCompleteDeg[i];
    const log = logFor(logs, r.step);
    inRange(
      "step " + r.step + " error_at_complete_deg",
      log === null ? null : log.errorAtCompleteDeg,
      r,
    );
  }

  for (let i = 0; i < spec.movingAtComplete.length; i += 1) {
    const flag = spec.movingAtComplete[i];
    const log = logFor(logs, flag.step);
    const moving = log === null || log.stillAtComplete === null ? null : !log.stillAtComplete;
    report(
      moving === flag.value,
      "step " + flag.step + " moving_at_complete = " + String(moving) + ", expected " +
        String(flag.value),
    );
  }

  const read = session.getTimerProbes();
  for (let i = 0; i < spec.timerAt.length; i += 1) {
    const want = spec.timerAt[i];
    const got = i < read.length ? read[i].timerS : null;
    inRange("step " + want.step + " timer at " + want.tS.toFixed(2) + " s", got, want);
  }

  if (spec.sessionComplete !== null) {
    report(
      session.isComplete() === spec.sessionComplete,
      "session_complete = " + session.isComplete() + ", expected " + spec.sessionComplete,
    );
  }

  checkStates(spec, logs, session.getStateLog(), report);

  for (let i = 0; i < problems.length; i += 1) {
    print(tag + " PROBLEM " + (i + 1) + ": " + problems[i]);
  }
  print(tag + " " + problems.length + " problems");
  expect(problems.length).toBe(0);
}

/**
 * What the brief asks of the states themselves, which the control set's numbers
 * do not cover: the count is never offered before the head is on the ring, a
 * step with no drift never shows the dimmed Moved state, and the trail that
 * points the way is never on screen while the count runs (design-brief.md,
 * "When things show"; visual-spec.md 5 to 7).
 */
function checkStates(
  spec: ScenarioRun,
  logs: StepLog[],
  marks: StateMark[],
  report: (ok: boolean, text: string) => void,
): void {
  for (let i = 0; i < marks.length; i += 1) {
    if (marks[i].state === STATE_COUNTING && marks[i].trail) {
      report(
        false,
        "the trail was on screen at " + marks[i].tS.toFixed(2) + " s while step " +
          marks[i].step + " was Counting",
      );
      return;
    }
  }
  report(true, "the trail was never on screen while the count ran");

  for (let i = 0; i < logs.length; i += 1) {
    const log = logs[i];
    if (log.drifts.length > 0) {
      continue;
    }
    let moved = -1;
    for (let m = 0; m < marks.length; m += 1) {
      if (marks[m].step === log.step && marks[m].state === STATE_MOVED) {
        moved = m;
      }
    }
    report(
      moved < 0,
      "step " + log.step + " recorded no drift, so it must never show Moved" +
        (moved < 0 ? "" : " (it did at " + marks[moved].tS.toFixed(2) + " s)"),
    );
  }

  if (!spec.headAware) {
    // With the rules off the timer runs from the moment the step appears, so
    // Counting is the only state there is. Nothing to order.
    return;
  }
  for (let i = 0; i < spec.completes.length; i += 1) {
    const step = spec.completes[i];
    let holdStill = -1;
    let counting = -1;
    for (let m = 0; m < marks.length; m += 1) {
      if (marks[m].step !== step) {
        continue;
      }
      if (holdStill < 0 && marks[m].state === STATE_HOLD_STILL) {
        holdStill = m;
      }
      if (counting < 0 && marks[m].state === STATE_COUNTING) {
        counting = m;
      }
    }
    report(
      holdStill >= 0 && counting > holdStill,
      "step " + step + " showed Hold still before it began Counting (" +
        (holdStill < 0 ? "never showed Hold still" : "at " + marks[holdStill].tS.toFixed(2) + " s") +
        ", counting " +
        (counting < 0 ? "never began" : "from " + marks[counting].tS.toFixed(2) + " s") +
        ")",
    );
  }
}
