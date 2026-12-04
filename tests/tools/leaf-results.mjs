// Writes results/leaf/leaf-results.json and results/leaf/README.md from the
// Lens Studio log of this session's LEAF runs, paired with the expectations in
// devpost/control-set.json. Every measured number comes out of the log and every
// expected number out of the control set: nothing here is typed by hand.
//
//   node tests/tools/leaf-results.mjs              the newest log
//   node tests/tools/leaf-results.mjs --file <log>
//   node tests/tools/leaf-results.mjs --out <folder>   write there, not results/leaf
//
// Where a scenario was run more than once, the last run is the one reported: it
// is the one against the code as it now stands.
//
// C10, my recorded session, gets a section of its own when its runs are in the
// log: per step, what I did, what the head-aware rule counted and what the plain
// timer would have passed. The session is the one tests/tools/session.mjs finds
// (the newest results/session/*-headpath, or --session FOLDER), and a C10 run is
// only reported when its own log line names that same folder, so a run left in
// the log from another session can never be reported as this one.
//
// A stand-in is never written into results/leaf. To look at the section a
// stand-in would produce, give --session FOLDER --stand-in --out <a folder
// outside results/>; the section is then headed as a stand-in.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, basename, resolve, relative, isAbsolute } from "node:path";
import { newestLog, readLines } from "./leaf-log.mjs";
import { findSession } from "./session.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const RESULTS_DIR = join(ROOT, "results", "leaf");

const MODE_KEY = { "head-aware": "head_aware", "timer-only": "timer_only" };

const argv = process.argv.slice(2);
const fileArg = argv.indexOf("--file");
const logFile = fileArg >= 0 ? argv[fileArg + 1] : newestLog();
const outArg = argv.indexOf("--out");
const OUT_DIR = outArg >= 0 ? resolve(argv[outArg + 1]) : RESULTS_DIR;

// The recorded session C10 is built from, or null where there is none yet.
const session = findSession(ROOT, argv);
if (session !== null && session.standIn) {
  if (!argv.includes("--stand-in")) {
    throw new Error(
      session.rel + " is a stand-in, not a recording of mine. Its runs are only reported with " +
        "--stand-in, and never into results/leaf.",
    );
  }
  // tmp/ is ignored by git, so nothing written there can be committed by mistake.
  const fromTmp = relative(join(ROOT, "tmp"), OUT_DIR);
  if (fromTmp === "" || fromTmp.startsWith("..") || isAbsolute(fromTmp)) {
    throw new Error("a stand-in's results are written under tmp/ only: give --out tmp/<folder>");
  }
}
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
    source: null,
    stand_in: null,
    start_step: null,
    checks_run: 0,
    problems: [],
    checks: [],
    said: [],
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
      out.start_step = asNumber(field(body, "start_step"));
      continue;
    }
    // A recorded step says which session folder its path came from. The folder
    // is quoted, since a phyphox export's name has spaces in it.
    const from = /\[otohome-leaf\] \S+ \S+ session source=("(?:[^"\\]|\\.)*") stand_in=(true|false)/.exec(body);
    if (from !== null) {
      out.source = JSON.parse(from[1]);
      out.stand_in = from[2] === "true";
      continue;
    }
    if (body.includes("session start")) {
      out.session_start_line = body;
      continue;
    }
    // Every line the Lens said, in order: it writes one whether or not a clip exists.
    const spoke = /^\[otohome\] say (\S+)$/.exec(body);
    if (spoke !== null) {
      out.said.push(spoke[1]);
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
      "does not end with the day; only doing the clinician setup again lifts it. Close is not the " +
      'way there: it closes the card. The card\'s second button, "Set up again with my clinician", ' +
      "opens the setup with nothing chosen and no Start until both rows are, and that Start is what " +
      "lifts the stop. The lying-flat question is then asked again, even the same day.",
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
  "day-1": {
    title: 'On the first day "A day without spinning" is not asked',
    expected:
      'visual-spec.md 9, "The programme\'s end": the question is asked once a day from the second ' +
      "day. On the day of the first session every start opens on the safety screens.",
  },
  "day-2-yes": {
    title: 'On the second day "Yes, it has" goes on to the safety screens and a session',
    expected:
      "clinical-spec.md 2.5: the sessions go on until 24 hours pass without positional vertigo. " +
      "The question is asked before the day's first session and before the safety screens, once " +
      'a day; "Yes, it has" leads to the safety screens and the session runs.',
  },
  "day-2-no": {
    title: 'On the second day "No, not once" ends the programme until setup is done again',
    expected:
      'clinical-spec.md 2.5: "stop sessions after 24 h with no positional vertigo". The end card ' +
      "shows the follow-up date, one month after the first session; every later start shows it " +
      "again and no ring, and once that date has passed the card says so, with the year. Close " +
      "closes the card; the second button opens the setup with nothing chosen; the setup done " +
      "again lifts the end, keeps the record and starts the count of days again. The programme " +
      "scenarios run on a fixed made-up calendar (day 1000 after 1 January 1970, in 1972), so the " +
      "dates in the checks below read as 1972.",
  },
  "day-8": {
    title: "On the eighth day the week card is shown once, then the safety screens",
    expected:
      'clinical-spec.md 2.5: prompt a return to the clinician "at the latest after 1 week of ' +
      'home sessions". Seven real days of sessions, then "Yes, it has" on day 8 shows "A week ' +
      'of sessions" once; it is a prompt, not a stop, and a safety "Yes" after it still stops ' +
      "the day.",
  },
  "day-2-double-pinch": {
    title: 'A double pinch on the card before it cannot answer "No, not once"',
    expected:
      '"No, not once" ends the programme on the person\'s own word, so a press made in the first ' +
      "0.4 s of the question is ignored and nothing is written; read and then answered, the same " +
      "button ends it.",
  },
  "day-3-flat-stop": {
    title: "A lying-flat stop still standing on day 3 is what a start opens on",
    expected:
      "clinical-spec.md 2.3 and visual-spec.md 9: the lying-flat stop holds until the clinician " +
      "setup is done again, and a stop comes before everything the programme's end added. On day " +
      "3 a start shows the lying-flat stop card, not the day question that is due that morning, " +
      "the week card or the safety screens, and the same on day 9 with the week card due as " +
      "well. The order is Memory.ts's opensOn, which the unit tests check and the flow now asks.",
  },
};

/** True for a step of C10, the recorded session: "C10.3". */
function isRecorded(run) {
  return /^C10\.[1-5]$/.test(run.scenario);
}

/**
 * A recorded step is this session's only when its own log line names this
 * session's folder. The same scenario id is generated for every session, so
 * without this a run left in the log from a stand-in would be reported as mine.
 */
function isThisSession(run) {
  return session !== null && run.source === session.rel && run.stand_in === session.standIn;
}

/** Hang the control set's expectations on the steps the log reported. */
function addExpectations(run) {
  if (isRecorded(run)) {
    const own = session.replay.scenarios.find((s) => s.id === run.scenario);
    const e = own === undefined ? {} : own.expect[MODE_KEY[run.mode]];
    run.title = own === undefined ? run.scenario : own.title;
    run.side = own === undefined ? session.replay.side : own.side;
    run.kind = "recorded";
    run.expected = JSON.stringify(e);
    run.expected_session_complete = null;
    for (const key of ["completes", "timer_s", "still_off_target_s"]) {
      for (const k of Object.keys(e[key] || {})) {
        stepOf(run, Number(k)).expected[key] = e[key][k];
      }
    }
    run.steps.sort((a, b) => a.step - b.step);
    return;
  }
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
const IS_TEST =
  /^otohome-(c\d|stop-control|safety-2-yes|flat-yes|double-pinch|clinician-setup|calibration|day-)/;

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
/** C10 runs in the log that belong to another session, or to none. */
const notThisSession = [];
for (const run of latest.values()) {
  const read = readRun(run);
  if (read.scenario === null) {
    continue; // a run that never reached the scenario's own first line
  }
  if (isRecorded(read) && !isThisSession(read)) {
    notThisSession.push(read);
    continue;
  }
  addExpectations(read);
  runs.push(read);
}
runs.sort((a, b) => (a.scenario === b.scenario ? a.mode.localeCompare(b.mode) : order(a) - order(b)));

function order(run) {
  if (isRecorded(run)) {
    // After C9, in step order.
    return cs.scenarios.findIndex((s) => s.id === "C10") + Number(run.scenario.slice(4)) / 10;
  }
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
  return run.kind !== "path" && run.kind !== "recorded";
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
  // The control set's planted paths only: my recorded session is one session,
  // reported in its own section and not counted into this.
  for (const r of runs.filter((x) => x.mode === mode && x.kind === "path")) {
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

// ---------------------------------------------------------------- the recording

/**
 * C10, per step: what I did, what the head-aware rule counted in the Lens and
 * what the plain timer passed there, each beside what
 * tools/holdrule/replay_session.py decided before the Lens ran. Null where the
 * log holds no C10 run of this session.
 */
function recordedSession() {
  const mine = runs.filter((r) => r.kind === "recorded");
  if (session === null || mine.length === 0) {
    return null;
  }
  const find = (step, mode) => mine.find((r) => r.scenario === "C10." + step && r.mode === mode);
  const lens = (run, step) => {
    if (run === undefined) {
      return null;
    }
    const s = run.steps.find((x) => x.step === step);
    const m = s === undefined ? null : s.measured;
    return {
      verdict: run.verdict,
      scenario_manager_line: run.scenario_manager_line,
      counted_s: m === null ? null : m.timer_s,
      still_off_target_s: m === null ? null : m.still_off_target_s,
      moving_s: m === null ? null : m.moving_s,
      completed: m === null ? null : m.completed_s !== null,
      completed_at_s: m === null ? null : m.completed_s,
      error_at_complete_deg: m === null ? null : m.error_at_complete_deg,
      drifts: m === null ? null : m.drifts,
      largest_drift_deg: m === null ? null : m.largest_drift_deg,
    };
  };
  const steps = [];
  for (const row of session.replay.steps) {
    if (row.found !== true) {
      steps.push({ step: row.step, name: row.name, found: false });
      continue;
    }
    steps.push({
      step: row.step,
      name: row.name,
      found: true,
      hold_needed_s: row.hold_needed_s,
      tolerance_deg: row.tolerance_deg,
      my_hold_s: row.my_hold_s,
      my_mean_error_deg: row.mean_error_in_my_hold_deg,
      head_aware: { expected: row.head_aware, lens: lens(find(row.step, "head-aware"), row.step) },
      timer_only: { expected: row.timer_only, lens: lens(find(row.step, "timer-only"), row.step) },
    });
  }
  return {
    about:
      "Control-set scenario C10: one recorded session replayed through the Lens one step at a " +
      "time, each step started at that step with the recorded head path from the end of the " +
      "previous hold to the end of this one. Expected is what tools/holdrule/replay_session.py " +
      "wrote into replay.json before the Lens ran; lens is what the Lens measured. The counted " +
      "seconds and the seconds still but off target must agree within 1 s, and the hold must " +
      "complete or not as expected.",
    source: session.rel,
    stand_in: session.standIn,
    key_hz: session.replay.key_hz,
    runs: mine.length,
    passed: mine.filter((r) => r.verdict === "PASSED").length,
    steps: steps,
  };
}

const recorded = recordedSession();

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
  recorded_session: recorded,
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
  if (r.kind !== "path") {
    continue; // the recorded session has its own table below
  }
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
if (recorded !== null) {
  const yes = (v) => (v === null || v === undefined ? "-" : v ? "yes" : "no");
  md.push(
    recorded.stand_in
      ? "## STAND-IN for my recorded session, one step at a time (C10)"
      : "## My recorded session, one step at a time (C10)",
  );
  md.push("");
  if (recorded.stand_in) {
    md.push(
      "**This is not a recording of mine.** It is a synthetic recording from",
      "`tools/headpath/make_synthetic.py` (`" + recorded.source + "`), run through the same path a real",
      "one takes, to show that the path works. Nothing in this section says anything about a person.",
      "",
    );
  } else {
    md.push(
      "My own Epley, recorded with a phone on my forehead (`" + recorded.source + "`) and replayed",
      "through the Lens one step at a time: for each step the Lens starts at that step and replays my",
      "head path from the end of my previous hold to the end of my hold for this one. It is replayed a",
      "step at a time because I paced the recording myself; replayed as one piece, the Lens would",
      "still be waiting at a step I had already left.",
      "",
    );
  }
  md.push(
    "The expected columns are what `tools/holdrule/replay_session.py` wrote into `replay.json` before",
    "any of it ran in the Lens. The Lens columns are read out of the log of the runs. The seconds",
    "counted and the seconds still but off target must agree within 1 s, and the hold must complete",
    "or not as expected: " + recorded.passed + " of " + recorded.runs + " runs passed.",
    "",
  );
  md.push("### What I did");
  md.push("");
  md.push("| Step | Hold needed | I held | My mean error while I held | Tolerance |");
  md.push("|---|---|---|---|---|");
  for (const s of recorded.steps) {
    if (!s.found) {
      md.push("| " + s.step + " " + s.name + " | | no hold found in the recording | | |");
      continue;
    }
    md.push(
      "| " + s.step + " " + s.name + " | " + f(s.hold_needed_s, 0) + " s | " + f(s.my_hold_s, 1) +
        " s | " + (s.my_mean_error_deg === null ? "-" : f(s.my_mean_error_deg, 1) + "°") + " | " +
        f(s.tolerance_deg, 0) + "° |",
    );
  }
  md.push("");
  md.push("### What the head-aware rule counted");
  md.push("");
  md.push("| Step | Counted in the Lens | expected | Still but off target in the Lens | expected | Hold completed in the Lens | expected | Verdict |");
  md.push("|---|---|---|---|---|---|---|---|");
  for (const s of recorded.steps.filter((x) => x.found)) {
    const l = s.head_aware.lens;
    const e = s.head_aware.expected;
    md.push(
      "| " + s.step + " | " + (l === null ? "not run" : f(l.counted_s, 2) + " s") + " | " +
        f(e.counted_s, 1) + " s | " + (l === null ? "-" : f(l.still_off_target_s, 2) + " s") + " | " +
        f(e.still_off_target_s, 1) + " s | " + (l === null ? "-" : yes(l.completed)) + " | " +
        yes(e.completed) + " | " + (l === null ? "-" : l.verdict) + " |",
    );
  }
  md.push("");
  md.push("### What the plain timer would have passed");
  md.push("");
  md.push("| Step | Hold completed in the Lens | expected | Face was off by, when it completed | Tolerance | Verdict |");
  md.push("|---|---|---|---|---|---|");
  for (const s of recorded.steps.filter((x) => x.found)) {
    const l = s.timer_only.lens;
    const e = s.timer_only.expected;
    md.push(
      "| " + s.step + " | " + (l === null ? "not run" : yes(l.completed)) + " | " + yes(e.completed) +
        " | " + (l === null || l.error_at_complete_deg === null ? "-" : f(l.error_at_complete_deg, 1) + "°") +
        " | " + f(s.tolerance_deg, 0) + "° | " + (l === null ? "-" : l.verdict) + " |",
    );
  }
  md.push("");
  const passedOutside = recorded.steps.filter(
    (s) =>
      s.found &&
      s.timer_only.lens !== null &&
      s.timer_only.lens.completed === true &&
      s.timer_only.lens.error_at_complete_deg !== null &&
      s.timer_only.lens.error_at_complete_deg > s.tolerance_deg,
  );
  const refused = recorded.steps.filter(
    (s) => s.found && s.head_aware.lens !== null && s.head_aware.lens.completed === false,
  );
  md.push(
    "The plain timer passed " + passedOutside.length + " of these holds with the face outside the step's",
    "tolerance" +
      (passedOutside.length === 0 ? "" : " (step " + passedOutside.map((s) => s.step).join(", step ") + ")") +
      ". The head-aware rule did not complete " + refused.length +
      (refused.length === 0 ? "" : " (step " + refused.map((s) => s.step).join(", step ") + ")") + ".",
    "",
  );
  md.push(
    recorded.stand_in
      ? "A synthetic path with one error planted in it. It is not evidence about anyone."
      : "One session of mine, on my own bed. It shows what the rule decides on a real head path. It is",
  );
  if (!recorded.stand_in) {
    md.push("not evidence about anyone else.");
  }
  md.push("");
}
// What was said, which every replayed path checks against what was shown.
const SAID_CHECKS = [
  "said each shown step's own line once, in order",
  "said nothing that belongs to another moment",
  '"Ten seconds left." once in each hold over 10 s',
  "the Moved line when a step showed Moved",
  '"Hold still." on entering Hold still',
];
const spokenRuns = runs.filter((r) => r.kind === "path" || r.kind === "recorded");
const spokenChecked = spokenRuns.filter((r) =>
  SAID_CHECKS.every((want) => r.checks.some((c) => c.text.indexOf(want) === 0)),
);
if (spokenChecked.length > 0) {
  const allFive = spokenChecked.filter((r) =>
    SAID_CHECKS.every((want) => r.checks.some((c) => c.text.indexOf(want) === 0 && c.ok)),
  );
  md.push("## What the Lens said");
  md.push("");
  md.push(
    "Everything shown in the manoeuvre is also spoken (`visual-spec.md` 8, the Spoken column), because the eyes may be",
    "shut while the room spins. The lines are 14 clips in `Assets/Voice`, made with ElevenLabs text to",
    "speech from the words in `Logic/Words.ts`. The Lens writes each line to the log as it says it, and",
    "every replayed path checks what it said against what it showed: each shown step's own line once and",
    'in order, for the ear being treated; "Ten seconds left." once in each 30 second hold and never in',
    'the 5 second one; the Moved line when a step showed Moved, at most once every 6 seconds; "Hold',
    'still." on entering Hold still, once the step\'s own line has had 2 seconds, and not again within 4',
    "seconds (where the count has begun by then it is not said at all); and nothing else. " +
      allFive.length + " of " + spokenChecked.length + " replayed runs passed all five.",
    "",
  );
  const example = (id, mode) => runs.find((r) => r.scenario === id && r.mode === mode);
  const rows = [
    [example("C1", "head-aware"), "a clean right-ear session"],
    [example("C5", "head-aware"), "a drift in the middle of position 3's hold"],
    [example("C7", "head-aware"), "the left ear"],
    [example("C1", "timer-only"), "the plain timer, which never asks for stillness"],
  ].filter((row) => row[0] !== undefined && row[0].said.length > 0);
  if (rows.length > 0) {
    md.push("| Run | What it is | The lines it said, in order |");
    md.push("|---|---|---|");
    for (const [r, what] of rows) {
      md.push("| " + r.scenario + ", " + r.mode + " | " + what + " | `" + r.said.join(" ") + "` |");
    }
    md.push("");
    md.push(
      "The ids are the clips' names: the list to record is [`devpost/voice-lines.md`](../../devpost/voice-lines.md).",
      "C9 below checks the next session's guide line, and the Stop scenario that nothing is said after Stop.",
      "",
    );
  }
}

const shown = runs.filter(isShown);
if (shown.length > 0) {
  md.push("## The safety stops, the setup, the calibration, the next session and the programme's end");
  md.push("");
  md.push(
    "These are not planted paths: they are about what the Lens shows, what a pinch does and what",
    "it remembers afterwards. Their buttons are pressed through LEAF's own interactor, which goes",
    "through the interaction kit, the Interactable on the button and the UI Kit's state machine,",
    "the same path a far-field pinch takes on the glasses. C8 and C9 are the control set's own;",
    "the rest are beyond it, from `clinical-spec.md` Part 2 and `design-brief.md`. The six named",
    "`day-` are the programme's end (`clinical-spec.md` 2.5, `visual-spec.md` 9): in them the day",
    'is moved on only by doing every session of the day and pressing "Skip ahead to 9:00 a.m.',
    'tomorrow", so the one that reaches day 8 has done a week of sessions. Every check each one ran:',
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
        "C9 in `control-set.md` also expects a spoken cue naming the 30 degrees. The Lens says the",
        "guide's line at that step, and this scenario checks that it was said once, there, in place of",
        "the step's own line. This falls short of the control set, and it is not edited to match. The",
        "lines are recorded clips, because Lens Studio's text-to-speech is deprecated, and one clip",
        'cannot name every angle, so the spoken line is "Last time you drifted here. Take it slowly."',
        "with no number in it.",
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

const outRel = relative(ROOT, OUT_DIR).split("\\").join("/");
console.log(
  "wrote " + outRel + "/leaf-results.json and " + outRel + "/README.md: " +
    results.passed +
    " passed, " +
    results.failed +
    " failed, of " +
    results.scenarios +
    " runs from " +
    results.log,
);
if (notThisSession.length > 0) {
  console.log(
    "left out " +
      notThisSession.length +
      " C10 runs that are in the log but belong to " +
      (session === null ? "no session this repository holds" : "another session than " + session.rel) +
      ": " +
      [...new Set(notThisSession.map((r) => JSON.stringify(r.source) + (r.stand_in ? " (stand-in)" : "")))].join(", "),
  );
}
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
