// Checks the Lens's hold rule against the reference it was ported from.
//
//   node tests/unit/holdrule.test.mjs
//
// Three checks, in order:
//   1. Assets/Scripts/Logic/Targets.ts holds devpost/epley-targets.json, value for value.
//   2. The vector helpers return what tools/holdrule/golden.json says they must.
//   3. Every planted path in devpost/control-set.json, run at 30 frames per second in both
//      modes, gives the per-step log in golden.json: times and seconds within one frame,
//      angles within 0.1 degree, drift counts exactly.
//
// Exits non-zero on any mismatch.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  KeyframePath,
  angleDeg,
  azEl,
  dirFromAzEl,
  run,
  slerp,
  stepsFromRows,
} from "../../Assets/Scripts/Logic/HoldRule.ts";
import { HOLD_RULE, LEFT_STEPS, RIGHT_STEPS } from "../../Assets/Scripts/Logic/Targets.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const readJson = (...parts) => JSON.parse(readFileSync(join(ROOT, ...parts), "utf8"));

const TARGETS = readJson("devpost", "epley-targets.json");
const CONTROL = readJson("devpost", "control-set.json");
const GOLDEN = readJson("tools", "holdrule", "golden.json");

const FRAME_S = 1 / GOLDEN.fps;
const TIME_TOL = FRAME_S + 1e-6;
const ANGLE_TOL = 0.1;
const VECTOR_TOL = 1e-6;

let failures = 0;
let checks = 0;

function fail(message) {
  failures += 1;
  console.log("  FAIL " + message);
}

function pass(message) {
  console.log("  ok   " + message);
}

function near(where, got, want, tol) {
  checks += 1;
  if (got === null || want === null) {
    if (got !== want) {
      fail(where + ": got " + String(got) + ", want " + String(want));
      return false;
    }
    return true;
  }
  if (typeof got !== "number" || !Number.isFinite(got)) {
    fail(where + ": got " + String(got) + ", want a number near " + String(want));
    return false;
  }
  const d = Math.abs(got - want);
  if (d > tol) {
    fail(
      where +
        ": got " +
        got.toFixed(4) +
        ", want " +
        Number(want).toFixed(4) +
        " (off by " +
        d.toFixed(4) +
        ", tolerance " +
        tol +
        ")",
    );
    return false;
  }
  return true;
}

function exact(where, got, want) {
  checks += 1;
  if (got !== want) {
    fail(where + ": got " + JSON.stringify(got) + ", want " + JSON.stringify(want));
    return false;
  }
  return true;
}

/** Deep equality for plain JSON values. Numbers compare with ===, so 0 and -0 match. */
function sameJson(a, b, path, problems) {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) {
      problems.push(path + ": one is an array, the other is not");
      return;
    }
    if (a.length !== b.length) {
      problems.push(path + ": length " + a.length + " against " + b.length);
      return;
    }
    for (let i = 0; i < a.length; i += 1) {
      sameJson(a[i], b[i], path + "[" + i + "]", problems);
    }
    return;
  }
  if (a !== null && b !== null && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    if (ka.join(",") !== kb.join(",")) {
      problems.push(path + ": keys " + ka.join("/") + " against " + kb.join("/"));
      return;
    }
    for (const k of ka) {
      sameJson(a[k], b[k], path + "." + k, problems);
    }
    return;
  }
  if (a !== b) {
    problems.push(path + ": " + JSON.stringify(a) + " against " + JSON.stringify(b));
  }
}

// ------------------------------------------------- 1. Targets.ts against the JSON

console.log("Targets.ts against devpost/epley-targets.json");
{
  const problems = [];
  sameJson(RIGHT_STEPS, TARGETS.right, "right", problems);
  sameJson(LEFT_STEPS, TARGETS.left, "left", problems);
  sameJson(HOLD_RULE, TARGETS.hold_rule, "hold_rule", problems);
  checks += 3;
  if (problems.length > 0) {
    for (const p of problems) {
      fail(p);
    }
  } else {
    pass(
      "RIGHT_STEPS (" +
        RIGHT_STEPS.length +
        " steps), LEFT_STEPS (" +
        LEFT_STEPS.length +
        " steps) and HOLD_RULE match the JSON exactly",
    );
  }
  // The rule's settings must also be the ones golden.json was built with.
  const g = [];
  sameJson(HOLD_RULE, GOLDEN.hold_rule, "golden.hold_rule", g);
  sameJson(HOLD_RULE, CONTROL.hold_rule, "control-set.hold_rule", g);
  checks += 2;
  if (g.length > 0) {
    for (const p of g) {
      fail(p);
    }
  } else {
    pass("HOLD_RULE matches golden.json and control-set.json");
  }
}

// ------------------------------------------------- 2. the vector helpers

console.log("vector helpers against golden.json vectors");
{
  for (const c of GOLDEN.vectors.dir_from_az_el) {
    const got = dirFromAzEl(c.az, c.el);
    for (let i = 0; i < 3; i += 1) {
      near("dirFromAzEl(" + c.az + ", " + c.el + ")[" + i + "]", got[i], c.dir[i], VECTOR_TOL);
    }
  }
  for (const c of GOLDEN.vectors.angle_deg) {
    near("angleDeg(" + c.a.join(",") + " ; " + c.b.join(",") + ")", angleDeg(c.a, c.b), c.deg, VECTOR_TOL);
  }
  for (const c of GOLDEN.vectors.az_el) {
    const got = azEl(c.dir);
    near("azEl(" + c.dir.join(",") + ").az", got[0], c.az_el[0], 1e-4);
    near("azEl(" + c.dir.join(",") + ").el", got[1], c.az_el[1], 1e-4);
  }
  for (const c of GOLDEN.vectors.slerp) {
    const got = slerp(c.a, c.b, c.s);
    for (let i = 0; i < 3; i += 1) {
      near("slerp(s = " + c.s + ")[" + i + "]", got[i], c.dir[i], VECTOR_TOL);
    }
  }
  if (failures === 0) {
    pass(
      GOLDEN.vectors.dir_from_az_el.length +
        " dirFromAzEl, " +
        GOLDEN.vectors.angle_deg.length +
        " angleDeg, " +
        GOLDEN.vectors.az_el.length +
        " azEl and " +
        GOLDEN.vectors.slerp.length +
        " slerp cases",
    );
  }
}

// ------------------------------------------------- 3. the scenarios

const byId = new Map();
for (const sc of CONTROL.scenarios) {
  byId.set(sc.id, sc);
}

const MODES = ["head_aware", "timer_only"];

function compareLogs(label, got, want) {
  if (!exact(label + ": step count", got.length, want.length)) {
    return;
  }
  for (let i = 0; i < want.length; i += 1) {
    const g = got[i].toPlain();
    const w = want[i];
    const at = label + " step " + w.step;
    exact(at + ".step", g.step, w.step);
    near(at + ".started_s", g.started_s, w.started_s, TIME_TOL);
    near(at + ".completed_s", g.completed_s, w.completed_s, TIME_TOL);
    near(at + ".time_to_complete_s", g.time_to_complete_s, w.time_to_complete_s, TIME_TOL);
    near(at + ".timer_s", g.timer_s, w.timer_s, TIME_TOL);
    near(at + ".hold_started_s", g.hold_started_s, w.hold_started_s, TIME_TOL);
    near(at + ".still_off_target_s", g.still_off_target_s, w.still_off_target_s, TIME_TOL);
    near(at + ".moving_s", g.moving_s, w.moving_s, TIME_TOL);
    near(at + ".mean_error_deg", g.mean_error_deg, w.mean_error_deg, ANGLE_TOL);
    near(at + ".error_at_complete_deg", g.error_at_complete_deg, w.error_at_complete_deg, ANGLE_TOL);
    near(at + ".largest_drift_deg", g.largest_drift_deg, w.largest_drift_deg, ANGLE_TOL);
    exact(at + ".still_at_complete", g.still_at_complete, w.still_at_complete);
    if (exact(at + ".drift count", g.drifts.length, w.drifts.length)) {
      for (let d = 0; d < w.drifts.length; d += 1) {
        near(at + ".drift[" + d + "].start_s", g.drifts[d].start_s, w.drifts[d].start_s, TIME_TOL);
        near(at + ".drift[" + d + "].end_s", g.drifts[d].end_s, w.drifts[d].end_s, TIME_TOL);
        near(
          at + ".drift[" + d + "].largest_deg",
          g.drifts[d].largest_deg,
          w.drifts[d].largest_deg,
          ANGLE_TOL,
        );
      }
    }
  }
}

console.log("scenarios at " + GOLDEN.fps + " frames per second, both modes");
let scenarioCount = 0;
let logCount = 0;
for (const want of GOLDEN.scenarios) {
  const sc = byId.get(want.id);
  if (sc === undefined) {
    fail(want.id + ": no such scenario in control-set.json");
    continue;
  }
  if (sc.kind !== "path") {
    fail(want.id + ": control-set.json calls it kind '" + sc.kind + "', not a path");
    continue;
  }
  if (sc.side !== want.side) {
    fail(want.id + ": side " + sc.side + " against golden's " + want.side);
  }
  const steps = stepsFromRows(sc.side === "left" ? LEFT_STEPS : RIGHT_STEPS);
  const path = new KeyframePath(sc.keyframes);
  scenarioCount += 1;
  const before = failures;
  for (const mode of MODES) {
    const expected = want.modes[mode];
    const out = run(path, steps, {
      params: HOLD_RULE,
      headAware: mode === "head_aware",
      fps: GOLDEN.fps,
      startStep: want.start_step === undefined ? null : want.start_step,
    });
    exact(want.id + " " + mode + ": frames", out.trace.length, expected.frames);
    compareLogs(want.id + " " + mode, out.logs, expected.logs);
    logCount += expected.logs.length;
  }
  if (failures === before) {
    pass(
      want.id +
        " (" +
        want.side +
        "): " +
        want.modes.head_aware.logs.length +
        " head-aware and " +
        want.modes.timer_only.logs.length +
        " timer-only step logs",
    );
  }
}

console.log("");
console.log(
  scenarioCount +
    " scenarios, " +
    logCount +
    " step logs, " +
    checks +
    " comparisons, " +
    failures +
    " failures",
);

if (failures > 0) {
  console.log("HOLD RULE PORT DOES NOT MATCH THE REFERENCE");
  process.exit(1);
}
console.log("the port matches the reference");
