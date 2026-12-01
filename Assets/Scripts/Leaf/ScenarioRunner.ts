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
//
// C10, my recorded session, goes through here too. It is replayed a step at a
// time, so each of its runs starts the Lens at its own step, and what it
// asserts is what tools/holdrule/replay_session.py wrote down before the run:
// the seconds counted and the seconds still but off target, and whether the
// hold completed. Each of its runs says which session folder its path came
// from, so tests/tools/leaf-results.mjs can never report one session's run as
// another's.

import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { StepLog } from "../Logic/HoldRule";
import { SAY_HOLD_STILL, SAY_MOVED, SAY_TEN_SECONDS, instructionSayId } from "../Logic/Words";
import { SaidMark, Session, StateMark } from "../Session";
import { ScenarioRun, StepRange } from "./OtohomeControlSet";

/** Seconds of session time per second of real time, for every scenario. */
export const REPLAY_SPEED = 6;

/** What a run's `source` reads when its path is one of the control set's own. */
const CONTROL_SET_SOURCE = "devpost/control-set.json";

const LEAD_IN_MS = 1500;
const POLL_MS = 100;
/** Long enough for the last ring to close, so the log is final. */
const TAIL_MS = 700;
/** Real seconds allowed beyond the path's own length before a run is given up. */
const SLACK_S = 20;

const STATE_HOLD_STILL = "Hold still";
const STATE_COUNTING = "Counting";
const STATE_MOVED = "Moved";
const STATE_DONE = "Done";

/** As Session.ts has them (visual-spec.md 8, the Spoken column). */
const HOLD_STILL_AGAIN_S = 4;
const TEN_LEFT_S = 10;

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
      spec.keyframes.length +
      " start_step=" +
      spec.startStep,
  );
  if (spec.source !== CONTROL_SET_SOURCE) {
    print(tag + " session source=" + JSON.stringify(spec.source) + " stand_in=" + spec.standIn);
  }

  const probes: number[][] = [];
  for (let i = 0; i < spec.timerAt.length; i += 1) {
    probes.push([spec.timerAt[i].step, spec.timerAt[i].tS]);
  }
  session.setTimerProbes(probes);

  await sleep(LEAD_IN_MS);
  // Only this run's lines: the list is not cleared by a session beginning.
  session.clearSaid();
  session.startReplaySession(
    spec.keyframes,
    0,
    spec.side,
    spec.startStep,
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

  for (let i = 0; i < spec.timerS.length; i += 1) {
    const r = spec.timerS[i];
    const log = logFor(logs, r.step);
    inRange("step " + r.step + " timer_s", log === null ? null : log.timerS, r);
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
  checkSaid(spec, session, logs, session.getStateLog(), session.getSaid(), report);

  for (let i = 0; i < problems.length; i += 1) {
    print(tag + " PROBLEM " + (i + 1) + ": " + problems[i]);
  }
  print(tag + " " + problems.length + " problems");
  expect(problems.length).toBe(0);
}

/**
 * What was said, against what was shown (visual-spec.md 8, the Spoken column;
 * CHARTER law 17, everything shown is also spoken). Read from the session's own
 * list of the lines it said, which it keeps whether or not a clip exists, so
 * this needs no audio.
 *
 *  - Each step whose ring was shown had its own line said once, in order, for
 *    the ear being treated, and no other step's line was said.
 *  - "Ten seconds left." once for each hold longer than 10 s whose count got to
 *    its last 10 s, and never for another.
 *  - The Moved line once for each time a step showed Moved, and never otherwise.
 *  - "Hold still." only on entering Hold still, never twice within 4 s, and
 *    never missing where 4 s had passed since the last one.
 *  - Nothing else: no guide and no calibration line in a session started here.
 */
function checkSaid(
  spec: ScenarioRun,
  session: Session,
  logs: StepLog[],
  marks: StateMark[],
  said: SaidMark[],
  report: (ok: boolean, text: string) => void,
): void {
  // The steps whose ring was shown, in order. A step the rule had moved on to
  // while the ring before it was still closing was never shown, so it is not
  // one of them.
  const shown: number[] = [];
  for (let i = 0; i < marks.length; i += 1) {
    if (marks[i].state !== STATE_DONE && shown.indexOf(marks[i].step) < 0) {
      shown.push(marks[i].step);
    }
  }
  const wantLines: string[] = [];
  for (let i = 0; i < shown.length; i += 1) {
    wantLines.push(instructionSayId(shown[i], spec.side));
  }
  const gotLines: string[] = [];
  const others: string[] = [];
  for (let i = 0; i < said.length; i += 1) {
    const id = said[i].id;
    if (id.indexOf("step-") === 0) {
      gotLines.push(id);
    } else if (id !== SAY_HOLD_STILL && id !== SAY_MOVED && id !== SAY_TEN_SECONDS) {
      others.push(id);
    }
  }
  report(
    gotLines.join(" ") === wantLines.join(" "),
    "said each shown step's own line once, in order: " +
      (gotLines.length === 0 ? "nothing" : gotLines.join(" ")) +
      (gotLines.join(" ") === wantLines.join(" ") ? "" : ", expected " + wantLines.join(" ")),
  );
  report(
    others.length === 0,
    "said nothing that belongs to another moment" +
      (others.length === 0 ? "" : ": " + others.join(" ")),
  );

  const count = (id: string, step: number): number => {
    let n = 0;
    for (let i = 0; i < said.length; i += 1) {
      if (said[i].id === id && said[i].step === step) {
        n += 1;
      }
    }
    return n;
  };

  // "Ten seconds left.", once in each long hold that reached its last 10 s.
  const tens: string[] = [];
  let tensRight = true;
  for (let i = 0; i < logs.length; i += 1) {
    const step = logs[i].step;
    const holdS = session.stepHoldS(step);
    const reached =
      shown.indexOf(step) >= 0 && holdS > TEN_LEFT_S && logs[i].timerS >= holdS - TEN_LEFT_S;
    const got = count(SAY_TEN_SECONDS, step);
    tens.push(step + ":" + got);
    if (got !== (reached ? 1 : 0)) {
      tensRight = false;
    }
  }
  report(
    tensRight,
    '"Ten seconds left." once in each hold over 10 s that reached its last 10 s, never in another ' +
      "(step:times " + tens.join(" ") + ")",
  );

  // The Moved line, once for each time a step showed Moved.
  let movedRight = true;
  const moved: string[] = [];
  for (let i = 0; i < shown.length; i += 1) {
    let entered = 0;
    for (let m = 0; m < marks.length; m += 1) {
      if (marks[m].step === shown[i] && marks[m].state === STATE_MOVED) {
        entered += 1;
      }
    }
    const got = count(SAY_MOVED, shown[i]);
    if (entered > 0 || got > 0) {
      moved.push(shown[i] + ":" + got + " of " + entered);
    }
    if (got !== entered) {
      movedRight = false;
    }
  }
  report(
    movedRight,
    "the Moved line once for each time a step showed Moved" +
      (moved.length === 0 ? ": no step did, and it was never said" : " (step:said of shown " + moved.join(" ") + ")"),
  );

  // "Hold still.", on entering Hold still and not again within 4 s.
  let holdRight = true;
  let holdSaid = 0;
  let lastSaidS = -1;
  for (let m = 0; m < marks.length; m += 1) {
    if (marks[m].state !== STATE_HOLD_STILL) {
      continue;
    }
    let here = 0;
    for (let i = 0; i < said.length; i += 1) {
      if (
        said[i].id === SAY_HOLD_STILL &&
        said[i].step === marks[m].step &&
        Math.abs(said[i].tS - marks[m].tS) < 1e-6
      ) {
        here += 1;
      }
    }
    const due = lastSaidS < 0 || marks[m].tS - lastSaidS >= HOLD_STILL_AGAIN_S;
    if (here !== (due ? 1 : 0)) {
      holdRight = false;
    }
    if (here > 0) {
      lastSaidS = marks[m].tS;
      holdSaid += here;
    }
  }
  let holdTotal = 0;
  for (let i = 0; i < said.length; i += 1) {
    if (said[i].id === SAY_HOLD_STILL) {
      holdTotal += 1;
    }
  }
  report(
    holdRight && holdTotal === holdSaid,
    '"Hold still." on entering Hold still and not again within ' +
      HOLD_STILL_AGAIN_S +
      " s: said " +
      holdTotal +
      " times" +
      (holdTotal === holdSaid ? "" : ", " + (holdTotal - holdSaid) + " of them not on entering Hold still"),
  );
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
