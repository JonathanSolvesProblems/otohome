// Writes results/leaf/leaf-results.json and results/leaf/README.md from the
// Lens Studio log of this session's LEAF runs, paired with the expectations in
// devpost/control-set.json. Every measured number comes out of the log and every
// expected number out of the control set: nothing here is typed by hand.
//
//   node tests/tools/leaf-results.mjs              the newest log
//   node tests/tools/leaf-results.mjs --file <log>
//
// Where a scenario was run more than once, the last run is the one reported: it
// is the one against the code as it now stands.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, basename } from "node:path";
import { newestLog, readLines } from "./leaf-log.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_DIR = join(ROOT, "results", "leaf");

const MODE_KEY = { "head-aware": "head_aware", "timer-only": "timer_only" };

const argv = process.argv.slice(2);
const fileArg = argv.indexOf("--file");
const logFile = fileArg >= 0 ? argv[fileArg + 1] : newestLog();
const cs = JSON.parse(readFileSync(join(ROOT, "devpost", "control-set.json"), "utf8"));

const scenarioById = new Map();
for (const sc of cs.scenarios) {
  scenarioById.set(sc.id, sc);
}

// ---------------------------------------------------------------- parsing

const field = (text, name) => {
  const m = new RegExp("\\b" + name + "=(\\S+)").exec(text);
  return m === null ? null : m[1];
};

const asNumber = (v) => (v === null || v === "none" ? null : Number(v));
const asBool = (v) => (v === null || v === "none" ? null : v === "true");

/** Split the kept log lines into one run per "RUNS: <leafId>". */
function runsIn(lines) {
  const runs = [];
  let open = null;
  for (const line of lines) {
    const starts = /\[DefaultLeafScenarioManager\] \[\s*[\d.]+s\]RUNS: (\S+)/.exec(line.body);
    if (starts !== null) {
      open = { leafId: starts[1], at: line.clock, lines: [], verdict: null, managerLine: null, wallS: null };
      runs.push(open);
      continue;
    }
    if (open === null) {
      continue;
    }
    const ends = /\[DefaultLeafScenarioManager\] \[\s*([\d.]+)s\]\[(\S+)\] (PASSED|FAILED)/.exec(
      line.body,
    );
    if (ends !== null && ends[2] === open.leafId) {
      open.verdict = ends[3];
      open.wallS = Number(ends[1]);
      open.managerLine = line.body;
      open = null;
      continue;
    }
    open.lines.push(line.body);
  }
  return runs;
}

function readRun(run) {
  const out = {
    leaf_id: run.leafId,
    scenario: null,
    mode: null,
    ran_at: run.at,
    verdict: run.verdict,
    wall_s: run.wallS,
    scenario_manager_line: run.managerLine,
    session_start_line: null,
    replay_speed: null,
    path_end_s: null,
    session_s: null,
    frozen: null,
    session_complete: null,
    capped_frames: null,
    capped_s: null,
    checks_run: 0,
    problems: [],
    checks: [],
    steps: [],
    timer_at: [],
  };
  for (const body of run.lines) {
    // C8 and C9 have no planted path of their own, so their first line is the
    // title. It carries the same scenario and mode as a path run's "path" line.
    const titled = /\[otohome-leaf\] (\S+) (\S+): /.exec(body);
    if (titled !== null && out.scenario === null) {
      out.scenario = titled[1];
      out.mode = titled[2];
    }
    const path = /\[otohome-leaf\] (\S+) (\S+) path /.exec(body);
    if (path !== null) {
      out.scenario = path[1];
      out.mode = path[2];
      out.path_end_s = asNumber(field(body, "end_s"));
      out.replay_speed = asNumber(field(body, "speed"));
      continue;
    }
    if (body.includes("session start")) {
      out.session_start_line = body;
      continue;
    }
    if (body.includes(" ran to session_s=")) {
      out.session_s = asNumber(field(body, "session_s"));
      out.frozen = asBool(field(body, "frozen"));
      out.session_complete = asBool(field(body, "complete"));
      out.capped_frames = asNumber(field(body, "capped_frames"));
      out.capped_s = asNumber(field(body, "capped_s"));
      continue;
    }
    const step = /\[otohome-leaf\] \S+ \S+ step (\d+) completed_s=/.exec(body);
    if (step !== null) {
      out.steps.push({
        step: Number(step[1]),
        measured: {
          completed_s: asNumber(field(body, "completed_s")),
          timer_s: asNumber(field(body, "timer_s")),
          hold_started_s: asNumber(field(body, "hold_started_s")),
          still_off_target_s: asNumber(field(body, "still_off_target_s")),
          moving_s: asNumber(field(body, "moving_s")),
          drifts: asNumber(field(body, "drifts")),
          largest_drift_deg: asNumber(field(body, "largest_drift_deg")),
          error_at_complete_deg: asNumber(field(body, "error_at_complete_deg")),
          still_at_complete: asBool(field(body, "still_at_complete")),
        },
        expected: {},
      });
      continue;
    }
    const probe = /\[otohome\] t=[\d.]+ step=(\d+) timer at ([\d.]+) = ([\d.]+)/.exec(body);
    if (probe !== null) {
      out.timer_at.push({
        step: Number(probe[1]),
        t_s: Number(probe[2]),
        measured: Number(probe[3]),
        expected: null,
      });
      continue;
    }
    const check = /\[otohome-leaf\] \S+ \S+ (.*)  (ok|FAILED)$/.exec(body);
    if (check !== null) {
      out.checks_run += 1;
      out.checks.push({ text: check[1], ok: check[2] === "ok" });
      continue;
    }
    const problem = /\[otohome-leaf\] \S+ \S+ PROBLEM \d+: (.*)$/.exec(body);
    if (problem !== null) {
      out.problems.push(problem[1]);
    }
  }
  return out;
}

// ---------------------------------------------------------------- expectations

function stepOf(run, step) {
  for (const s of run.steps) {
    if (s.step === step) {
      return s;
    }
  }
  const made = { step: step, measured: null, expected: {} };
  run.steps.push(made);
  return made;
}

/**
 * The scenarios the control set does not carry: the Stop control, which
 * design-brief.md asks for, and the safety, setup and calibration scenarios
 * clinical-spec.md asks for. Each is reported by the checks it ran.
 */
const BEYOND = {
  Stop: {
    title: "Stop beside the ring ends the session and records nothing",
    expected:
      'design-brief.md, "Hands and input": a large Stop near each ring. The session clock ' +
      "stops where it stopped, no further grain settles, and the Stop control goes with the ring.",
  },
  "safety-2-yes": {
    title: '"Yes" on the second safety screen stops the session, and keeps it stopped',
    expected:
      'clinical-spec.md 2.1: "Do not start. Contact your clinician today." The card carries that ' +
      "message, no ring appears, and for the rest of that day a new start shows the card again. " +
      "The next day the safety screens come back.",
  },
  "flat-yes": {
    title: '"Yes" to the lying-flat question stops the program until setup is done again',
    expected:
      'clinical-spec.md 2.3: "If yes: stop the Epley program and contact the clinician." The stop ' +
      "does not end with the day; only doing the clinician setup again lifts it.",
  },
  "double-pinch": {
    title: "A quick second pinch does not answer the screen it has not read",
    expected:
      "Both safety screens carry the same two answers in the same two places, so a press made in " +
      "the first moments of a card is ignored: one pinch, one answer.",
  },
  "clinician-setup": {
    title: "The ear and the sessions a day the clinician set are the ones the Lens uses",
    expected:
      "clinical-spec.md Part 2: the ear and the number of sessions come from the clinician. Left " +
      "and two a day reach the session as the left ear's targets and \"Session 1 of 2 today\".",
  },
  calibration: {
    title: "The bed frame is set from a head that is still and level, and no other",
    expected:
      "clinical-spec.md 4.1: +z is the face direction flattened to horizontal. A head held still " +
      "but thirty degrees down is not accepted however long it is held; level and still is.",
  },
};

/** Hang the control set's expectations on the steps the log reported. */
function addExpectations(run) {
  const sc = scenarioById.get(run.scenario);
  if (sc === undefined) {
    const beyond = BEYOND[run.scenario];
    run.title = beyond === undefined ? run.scenario : beyond.title;
    run.side = "right";
    run.kind = "beyond the control set";
    run.expected = beyond === undefined ? "" : beyond.expected;
    run.expected_session_complete = null;
    return;
  }
  run.title = sc.title;
  run.side = sc.side;
  run.kind = sc.kind;
  if (sc.kind !== "path") {
    // C8's expectation is one sentence in both modes; C9's is a guide or null.
    const key = MODE_KEY[run.mode];
    const own = key === undefined ? sc.expect.head_aware : sc.expect[key];
    run.expected = typeof own === "string" ? own : JSON.stringify(own);
    run.expected_session_complete = null;
    return;
  }
  const e = sc.expect[MODE_KEY[run.mode]];
  run.expected_session_complete = e.session_complete === undefined ? null : e.session_complete;

  const put = (obj, key) => {
    for (const k of Object.keys(obj || {})) {
      stepOf(run, Number(k)).expected[key] = obj[k];
    }
  };
  put(e.completes, "completes");
  put(e.complete_at_s, "complete_at_s");
  put(e.timer_zero_until_s, "timer_zero_until_s");
  put(e.still_off_target_s, "still_off_target_s");
  put(e.drifts, "drifts");
  put(e.largest_drift_deg, "largest_drift_deg");
  put(e.error_at_complete_deg, "error_at_complete_deg");
  put(e.moving_at_complete, "moving_at_complete");
  for (const p of e.timer_at || []) {
    for (const got of run.timer_at) {
      if (got.step === p.step && Math.abs(got.t_s - p.t_s) < 0.01) {
        got.expected = p.between;
      }
    }
  }
  run.steps.sort((a, b) => a.step - b.step);
}

// ---------------------------------------------------------------- building

/** Every scenario that is a test. The captures hold a frame and assert nothing. */
const IS_TEST = /^otohome-(c\d|stop-control|safety-2-yes|flat-yes|double-pinch|clinician-setup|calibration)/;

const lines = readLines(logFile);
const all = runsIn(lines).filter((r) => r.verdict !== null && IS_TEST.test(r.leafId));
if (all.length === 0) {
  throw new Error("no finished otohome LEAF run in " + logFile);
}

// The last run of each scenario is the one that stands.
const latest = new Map();
for (const run of all) {
  latest.set(run.leafId, run);
}

const runs = [];
for (const run of latest.values()) {
  const read = readRun(run);
  if (read.scenario === null) {
    continue; // a run that never reached the scenario's own first line
  }
  addExpectations(read);
  runs.push(read);
}
runs.sort((a, b) => (a.scenario === b.scenario ? a.mode.localeCompare(b.mode) : order(a) - order(b)));

function order(run) {
  const i = cs.scenarios.findIndex((s) => s.id === run.scenario);
  if (i >= 0) {
    return i;
  }
  const beyond = Object.keys(BEYOND);
  const j = beyond.indexOf(run.scenario);
  return 900 + (j < 0 ? beyond.length : j);
}

/** Scenarios about what the Lens shows, rather than what the rule measured. */
function isShown(run) {
  return run.kind !== "path";
}

// Only a planted path has a replay speed; C8 and C9 drive the flow instead.
const speeds = new Set(
  runs.filter((r) => r.replay_speed !== null).map((r) => r.replay_speed),
);

// ---------------------------------------------------------------- the ablation

const targets = JSON.parse(readFileSync(join(ROOT, "devpost", "epley-targets.json"), "utf8"));
const toleranceOf = (side, step) => {
  const rows = side === "left" ? targets.left : targets.right;
  for (const row of rows) {
    if (row.step === step) {
      return row.tolerance_deg;
    }
  }
  throw new Error("no step " + step + " in epley-targets.json");
};

/**
 * The one number the ablation is for: holds each mode called complete, and how
 * many of those it called complete with the face outside the step's own
 * tolerance. A hold credited to someone whose head is not in the position is
 * what the printed sheet and the instruction apps do.
 */
function tally(mode) {
  let held = 0;
  let outside = 0;
  const cases = [];
  for (const r of runs.filter((x) => x.mode === mode)) {
    for (const s of r.steps) {
      if (s.measured === null || s.measured.completed_s === null) {
        continue;
      }
      held += 1;
      const tol = toleranceOf(r.side, s.step);
      const e = s.measured.error_at_complete_deg;
      if (e !== null && e > tol) {
        outside += 1;
        cases.push({
          scenario: r.scenario,
          step: s.step,
          error_deg: e,
          tolerance_deg: tol,
        });
      }
    }
  }
  return { holds_completed: held, holds_outside_tolerance: outside, cases: cases };
}

const ablation = {
  about:
    "Holds each mode called complete on the same recorded paths, and how many of them it called " +
    "complete with the face outside the step's own tolerance from epley-targets.json. Step 5 is " +
    "judged on elevation only, as the rule judges it.",
  head_aware: tally("head-aware"),
  timer_only: tally("timer-only"),
};

const results = {
  about:
    "Every path scenario of devpost/control-set.json run in the Lens Studio preview as a LEAF " +
    "test, in both modes: the head-aware hold rule, and the timer-only ablation of control-set.md " +
    "\"Ablation\" on the same recorded paths. Measured numbers are read out of the Lens Studio log " +
    "of the runs; expected numbers are devpost/control-set.json's own. The verdict is the LEAF " +
    "scenario manager's line, not the plugin's.",
  written: new Date().toISOString().slice(0, 10),
  control_set: cs.version,
  log: basename(logFile),
  replay_speed: speeds.size === 1 ? [...speeds][0] : [...speeds],
  fixed_step_s: 1 / 30,
  scenarios: runs.length,
  passed: runs.filter((r) => r.verdict === "PASSED").length,
  failed: runs.filter((r) => r.verdict !== "PASSED").length,
  ablation: ablation,
  runs: runs,
};

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, "leaf-results.json"), JSON.stringify(results, null, 1) + "\n", "utf8");

// ---------------------------------------------------------------- the README

const f = (v, places) => (v === null || v === undefined ? "-" : Number(v).toFixed(places));
const win = (v) => (v === undefined || v === null ? "-" : f(v[0], 2) + " to " + f(v[1], 2));

function completionRow(run) {
  const cells = [];
  for (const s of run.steps) {
    if (s.expected.completes === false) {
      cells.push(s.step + ": never" + (s.measured && s.measured.completed_s === null ? "" : " ?"));
    } else if (s.expected.complete_at_s !== undefined) {
      cells.push(s.step + ": " + f(s.measured === null ? null : s.measured.completed_s, 2));
    }
  }
  return cells.join(", ");
}

const md = [];
md.push("# The hold rule in the Lens, against the plain timer");
md.push("");
md.push(
  "Every path scenario of [`devpost/control-set.json`](../../devpost/control-set.json) run in the",
  "Lens Studio preview as a LEAF test, twice: once with the head-aware hold rule, and once as the",
  "timer-only ablation of `control-set.md` \"Ablation\", where the on-target, margin and stillness",
  "checks are off and each step's timer runs from the moment the step appears. Both modes replay the",
  "same planted head paths through the same Lens.",
  "",
);
md.push(
  "Written by `node tests/tools/leaf-results.mjs` from the Lens Studio log of the runs (`" +
    results.log +
    "`) and from the control set. Nothing in this file is typed by hand. The verdict in each row is",
  "the LEAF scenario manager's own line, which is the verdict even when the MCP call that started the",
  "run times out at the transport.",
  "",
);
md.push(
  "The replay runs at " +
    results.replay_speed +
    " seconds of session time per second of real time, in fixed steps of 1/30 s, so the Lens asks the",
  "rule the same questions at the same times as the Node reference at 30 frames per second. That is",
  "what brings a 205 s scenario inside a 60 s call.",
  "",
);
md.push("## Verdicts");
md.push("");
md.push("| Scenario | Mode | Verdict | Manager's line | Real s | Session s |");
md.push("|---|---|---|---|---|---|");
for (const r of runs) {
  md.push(
    "| " +
      r.scenario +
      " | " +
      r.mode +
      " | " +
      r.verdict +
      " | `" +
      r.scenario_manager_line.replace(/^\[DefaultLeafScenarioManager\] /, "") +
      "` | " +
      f(r.wall_s, 1) +
      " | " +
      f(r.session_s, 1) +
      " |",
  );
}
md.push("");
md.push("## Measured against expected");
md.push("");
md.push(
  "`complete_at_s` is the session time the step completed; the window beside it is the control set's.",
  "A step the control set says must not complete is shown as `never`.",
  "",
);
md.push("| Scenario | Mode | Step | complete_at_s | expected | timer first ran | must be ≥ | drifts | expected | largest drift | expected |");
md.push("|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of runs) {
  for (const s of r.steps) {
    const m = s.measured;
    const e = s.expected;
    if (Object.keys(e).length === 0) {
      continue;
    }
    md.push(
      "| " +
        r.scenario +
        " | " +
        r.mode +
        " | " +
        s.step +
        " | " +
        (m === null ? "-" : m.completed_s === null ? "never" : f(m.completed_s, 2)) +
        " | " +
        (e.completes === false ? "never" : win(e.complete_at_s)) +
        " | " +
        (m === null ? "-" : m.hold_started_s === null ? "never" : f(m.hold_started_s, 2)) +
        " | " +
        (e.timer_zero_until_s === undefined ? "-" : f(e.timer_zero_until_s, 2)) +
        " | " +
        (m === null ? "-" : f(m.drifts, 0)) +
        " | " +
        (e.drifts === undefined ? "-" : f(e.drifts, 0)) +
        " | " +
        (m === null ? "-" : f(m.largest_drift_deg, 1)) +
        " | " +
        (e.largest_drift_deg === undefined ? "-" : win(e.largest_drift_deg)) +
        " |",
    );
  }
}
md.push("");
md.push("## The ablation");
md.push("");
md.push(
  "On the same recorded paths, the plain timer called **" +
    ablation.timer_only.holds_outside_tolerance +
    " of its " +
    ablation.timer_only.holds_completed +
    " completed holds** complete with the face outside the step's own tolerance. The head-aware rule",
);
md.push(
  "called " +
    ablation.head_aware.holds_outside_tolerance +
    " of its " +
    ablation.head_aware.holds_completed +
    ". The holds the timer credited to a head that was not in the position:",
  "",
);
md.push("| Scenario | Step | Face was off by | Tolerance |");
md.push("|---|---|---|---|");
for (const c of ablation.timer_only.cases) {
  md.push(
    "| " + c.scenario + " | " + c.step + " | " + f(c.error_deg, 1) + "° | " + f(c.tolerance_deg, 0) + "° |",
  );
}
md.push("");
md.push("### Side by side");
md.push("");
md.push(
  "What the head-aware rule did on each path, and what the plain timer did on the same path. The",
  "error is how far the face was from that step's target at the moment the step was called complete,",
  "as the rule measures it: an angle for steps 1 to 4, an elevation gap for step 5.",
  "",
);
md.push("| Scenario | Path | Head-aware | Timer-only |");
md.push("|---|---|---|---|");
const byScenario = new Map();
for (const r of runs) {
  if (r.kind !== "path") {
    continue;
  }
  if (!byScenario.has(r.scenario)) {
    byScenario.set(r.scenario, {});
  }
  byScenario.get(r.scenario)[r.mode] = r;
}
for (const [id, pair] of byScenario) {
  const ha = pair["head-aware"];
  const to = pair["timer-only"];
  const steps = (run) => {
    if (run === undefined) {
      return "-";
    }
    const done = run.steps.filter((s) => s.measured !== null && s.measured.completed_s !== null);
    const worst = run.steps
      .filter((s) => s.measured !== null && s.measured.error_at_complete_deg !== null)
      .reduce((a, s) => Math.max(a, s.measured.error_at_complete_deg), 0);
    return (
      done.length +
      " of 5 steps held, worst error at completion " +
      f(worst, 1) +
      "°" +
      (run.session_complete ? ", session complete" : ", session not complete")
    );
  };
  md.push(
    "| " +
      id +
      " | " +
      (ha === undefined ? to.title : ha.title) +
      " | " +
      steps(ha) +
      " | " +
      steps(to) +
      " |",
  );
}
md.push("");
const shown = runs.filter(isShown);
if (shown.length > 0) {
  md.push("## The safety stops, the setup, the calibration and the next session");
  md.push("");
  md.push(
    "These are not planted paths: they are about what the Lens shows, what a pinch does and what",
    "it remembers afterwards. Their buttons are pressed through LEAF's own interactor, which goes",
    "through the interaction kit, the Interactable on the button and the UI Kit's state machine,",
    "the same path a far-field pinch takes on the glasses. C8 and C9 are the control set's own;",
    "the rest are beyond it, from `clinical-spec.md` Part 2 and `design-brief.md`. Every check each",
    "one ran:",
    "",
  );
  for (const r of shown) {
    md.push("**" + r.scenario + ", " + r.mode + "**: " + r.title);
    md.push("");
    md.push("Expected: " + r.expected);
    md.push("");
    for (const c of r.checks) {
      md.push("- " + (c.ok ? "ok" : "**FAILED**") + ": " + c.text);
    }
    md.push("");
    if (r.scenario === "C9") {
      md.push(
        "C9 in `control-set.md` also expects a spoken cue naming the drift. The Lens does not",
        "speak: Lens Studio's text-to-speech is deprecated, so every line of `visual-spec.md`",
        "section 8 is shown and none is spoken, and the extra guide reaches the person as the line",
        '"' +
          "Last time you drifted here." +
          '" with the trail of grains, which is what this scenario checks. The control set is not',
        "edited to match; this is the Lens falling short of it, written down.",
        "",
      );
    }
  }
}
md.push("## The frozen frame");
md.push("");
md.push(
  "[`freeze-c1-step2-22s.png`](freeze-c1-step2-22s.png) is C1 stopped at 22 s of session time, in the",
  "middle of step 2's hold. In replay mode `freezeAtS` stops the clock there and holds the frame, so a",
  "capture does not have to be timed against a running count. The same setting is what stops each",
  "scenario at the end of its planted path, so the Lens asks the rule exactly the questions the Node",
  "reference asked and no more.",
  "",
);
md.push(
  "The full numbers, every check the scenarios ran and the scenario manager's lines are in",
  "[`leaf-results.json`](leaf-results.json).",
  "",
);

writeFileSync(join(OUT_DIR, "README.md"), md.join("\n"), "utf8");

console.log(
  "wrote results/leaf/leaf-results.json and results/leaf/README.md: " +
    results.passed +
    " passed, " +
    results.failed +
    " failed, of " +
    results.scenarios +
    " runs from " +
    results.log,
);
for (const r of runs) {
  console.log(
    "  " +
      r.scenario.padEnd(4) +
      r.mode.padEnd(12) +
      r.verdict.padEnd(7) +
      f(r.wall_s, 1).padStart(6) +
      " s real, " +
      f(r.session_s, 1).padStart(6) +
      " s session, " +
      r.checks_run +
      " checks, " +
      r.problems.length +
      " problems",
  );
}
