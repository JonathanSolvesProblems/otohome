// Shared by the LEAF scenarios: play a planted head path from
// devpost/control-set.json through HeadPose's replay mode, then check the hold
// rule's own step log against the outcome the control set expects of the
// head-aware rule. No button is touched; the thing under test is the rule.

import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { StepLog } from "../Logic/HoldRule";
import { Session } from "../Session";
import { ScenarioExpectation } from "./OtohomeControlSet";

function findSession(): Session {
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

function inRange(label: string, value: number, lo: number, hi: number): void {
  const ok = value >= lo && value <= hi;
  print(
    "[otohome-leaf] " +
      label +
      " = " +
      value.toFixed(2) +
      " expected " +
      lo.toFixed(2) +
      " to " +
      hi.toFixed(2) +
      (ok ? "  ok" : "  FAILED"),
  );
  expect(ok).toBe(true);
}

export async function runControlSetScenario(
  spec: ScenarioExpectation,
  timeoutS: number,
): Promise<void> {
  const session = findSession();
  print("[otohome-leaf] " + spec.id + ": " + spec.title);
  session.startReplaySession(spec.keyframes, 0, spec.side, 1, true);

  const until = getTime() + timeoutS;
  while (!session.isComplete() && getTime() < until) {
    await sleep(250);
  }
  // Let the last ring close so the log is final.
  await sleep(500);

  const logs = session.getLogs();
  print("[otohome-leaf] " + spec.id + ": " + logs.length + " step logs");

  for (let i = 0; i < logs.length; i += 1) {
    const log = logs[i];
    print(
      "[otohome-leaf] step " +
        log.step +
        " completed_s=" +
        (log.completedS === null ? "none" : log.completedS.toFixed(2)) +
        " timer_s=" +
        log.timerS.toFixed(2) +
        " hold_started_s=" +
        (log.holdStartedS === null ? "none" : log.holdStartedS.toFixed(2)) +
        " still_off_target_s=" +
        log.stillOffTargetS.toFixed(2) +
        " drifts=" +
        log.drifts.length,
    );
  }

  for (let i = 0; i < spec.completes.length; i += 1) {
    const step = spec.completes[i];
    const log = logFor(logs, step);
    expect(log !== null).toBe(true);
    expect(log.completedS !== null).toBe(true);
  }

  for (let i = 0; i < spec.doesNotComplete.length; i += 1) {
    const log = logFor(logs, spec.doesNotComplete[i]);
    expect(log === null || log.completedS === null).toBe(true);
  }

  for (let i = 0; i < spec.completeAtS.length; i += 1) {
    const r = spec.completeAtS[i];
    const log = logFor(logs, r.step);
    expect(log !== null && log.completedS !== null).toBe(true);
    inRange(spec.id + " step " + r.step + " complete_at_s", log.completedS, r.lo, r.hi);
  }

  // The timer must still be at zero at this time, so the first frame it ran
  // comes no earlier.
  for (let i = 0; i < spec.timerZeroUntilS.length; i += 1) {
    const r = spec.timerZeroUntilS[i];
    const log = logFor(logs, r.step);
    expect(log !== null).toBe(true);
    const started = log.holdStartedS;
    const ok = started === null || started >= r.lo;
    print(
      "[otohome-leaf] " +
        spec.id +
        " step " +
        r.step +
        " timer first ran at " +
        (started === null ? "never" : started.toFixed(2)) +
        ", must be at or after " +
        r.lo.toFixed(2) +
        (ok ? "  ok" : "  FAILED"),
    );
    expect(ok).toBe(true);
  }

  for (let i = 0; i < spec.stillOffTargetS.length; i += 1) {
    const r = spec.stillOffTargetS[i];
    const log = logFor(logs, r.step);
    expect(log !== null).toBe(true);
    inRange(
      spec.id + " step " + r.step + " still_off_target_s",
      log.stillOffTargetS,
      r.lo,
      r.hi,
    );
  }

  for (let i = 0; i < spec.drifts.length; i += 1) {
    const r = spec.drifts[i];
    const log = logFor(logs, r.step);
    expect(log !== null).toBe(true);
    inRange(spec.id + " step " + r.step + " drifts", log.drifts.length, r.lo, r.hi);
  }

  print(
    "[otohome-leaf] " +
      spec.id +
      " session_complete=" +
      session.isComplete() +
      " expected " +
      spec.sessionComplete,
  );
  expect(session.isComplete()).toBe(spec.sessionComplete);
}
