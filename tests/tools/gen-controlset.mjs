// Writes the Lens's LEAF tests from devpost/control-set.json, so every keyframe
// and every expected number in them is that file's own, never typed again by
// hand. The control set is the authority and this generator does not change it.
//
//   node tests/tools/gen-controlset.mjs            write the files
//   node tests/tools/gen-controlset.mjs --check    fail if any is out of date
//
// Generated:
//   Assets/Scripts/Leaf/OtohomeControlSet.ts          paths and expectations
//   Assets/Scripts/Leaf/Scenarios/Otohome*Scenario.ts one per scenario and mode
//   Assets/Scripts/Leaf/LeafIndex.ts                  the scenarios LEAF lists
//
// Every path scenario is generated in both modes: head-aware, and the timer-only
// ablation of control-set.md's "Ablation". An expectation key the generator does
// not know stops it, rather than being quietly dropped.

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CONTROL_SET = join(ROOT, "devpost", "control-set.json");
const LEAF_DIR = join(ROOT, "Assets", "Scripts", "Leaf");
const SCENARIO_DIR = join(LEAF_DIR, "Scenarios");

/** The path scenarios built as LEAF tests, in the order they are listed. */
const WANTED = ["C1", "C1b", "C2", "C3", "C4", "C5", "C6a", "C6b", "C6c", "C7"];

/**
 * C8 is the safety stop and C9 the next session's extra guide. Neither is a
 * planted path: they are about what the Lens shows and what a pinch does. C8 is
 * one scenario, because the control set says the safety check is not part of the
 * ablation; C9 is one per mode, because what it expects differs between them.
 */
const UI_WANTED = ["C8"];
const GUIDE_WANTED = ["C9"];

/**
 * Scenarios written by hand that LEAF must still list: the captures, which hold
 * a frame for a screenshot, the Stop control, and the safety and setup
 * scenarios that design-brief.md and clinical-spec.md ask for and the control
 * set does not cover. The generator owns LeafIndex.ts, so anything registered
 * there has to be named here too.
 */
const HAND_WRITTEN = [
  { id: "otohome-stop-control", cls: "StopControlScenario", from: "./StopControlScenario" },
  { id: "otohome-safety-2-yes", cls: "SafetyTwoYesScenario", from: "./SafetyTwoYesScenario" },
  { id: "otohome-flat-yes", cls: "FlatYesScenario", from: "./FlatYesScenario" },
  { id: "otohome-double-pinch", cls: "DoublePinchScenario", from: "./DoublePinchScenario" },
  { id: "otohome-clinician-setup", cls: "ClinicianSetupScenario", from: "./ClinicianSetupScenario" },
  { id: "otohome-calibration", cls: "CalibrationScenario", from: "./CalibrationScenario" },
  { id: "otohome-capture-hold", cls: "CaptureHold", from: "./CaptureHold" },
  { id: "otohome-capture-ceiling", cls: "CaptureCeiling", from: "./CaptureCeiling" },
  { id: "otohome-capture-floor", cls: "CaptureFloor", from: "./CaptureFloor" },
  { id: "otohome-capture-done", cls: "CaptureDone", from: "./CaptureDone" },
  { id: "otohome-capture-edge", cls: "CaptureEdge", from: "./CaptureEdge" },
  { id: "otohome-capture-replay-step-4", cls: "CaptureReplayStep4", from: "./CaptureReplayStep4" },
  { id: "otohome-capture-safety-screen", cls: "CaptureSafetyScreen", from: "./CaptureSafetyScreen" },
  { id: "otohome-capture-setup", cls: "CaptureSetup", from: "./CaptureSetup" },
  { id: "otohome-capture-record", cls: "CaptureRecord", from: "./CaptureRecord" },
  { id: "otohome-capture-stop-control", cls: "CaptureStopControl", from: "./CaptureStopControl" },
  {
    id: "otohome-capture-next-session-guide",
    cls: "CaptureNextSessionGuide",
    from: "./CaptureNextSessionGuide",
  },
];

const MODES = [
  { key: "head_aware", slug: "head-aware", camel: "HeadAware", upper: "HEAD_AWARE" },
  { key: "timer_only", slug: "timer-only", camel: "TimerOnly", upper: "TIMER_ONLY" },
];

/**
 * Every expectation key control-set.json may carry for a path scenario. A key
 * not in here stops the generator: an expectation the Lens quietly does not
 * check is worse than no generated file at all. The shapes themselves are
 * checked as each key is written out.
 */
const KNOWN_KEYS = [
  "completes",
  "complete_at_s",
  "timer_zero_until_s",
  "still_off_target_s",
  "drifts",
  "largest_drift_deg",
  "error_at_complete_deg",
  "moving_at_complete",
  "timer_at",
  "session_complete",
];

function num(n) {
  return Number.isInteger(n) ? n.toFixed(1) : String(n);
}

/** Step keys in numeric order, so a re-run writes byte-identical files. */
function stepKeys(obj) {
  return Object.keys(obj || {}).sort((a, b) => Number(a) - Number(b));
}

function ranges(obj, paired) {
  const out = [];
  for (const k of stepKeys(obj)) {
    const v = obj[k];
    if (paired) {
      if (!Array.isArray(v) || v.length !== 2) {
        throw new Error("expected a [lo, hi] pair at step " + k + ", got " + JSON.stringify(v));
      }
      out.push("    {step: " + k + ", lo: " + num(v[0]) + ", hi: " + num(v[1]) + "},");
    } else {
      if (typeof v !== "number") {
        throw new Error("expected a number at step " + k + ", got " + JSON.stringify(v));
      }
      out.push("    {step: " + k + ", lo: " + num(v) + ", hi: " + num(v) + "},");
    }
  }
  return out.join("\n");
}

function flags(obj, want) {
  return stepKeys(obj)
    .filter((k) => obj[k] === want)
    .map(Number);
}

function flagRows(obj) {
  return stepKeys(obj)
    .map((k) => "    {step: " + k + ", value: " + (obj[k] === true) + "},")
    .join("\n");
}

function timerAtRows(list) {
  if (!Array.isArray(list)) {
    throw new Error("timer_at must be a list");
  }
  return list
    .map((p) => {
      if (!Array.isArray(p.between) || p.between.length !== 2) {
        throw new Error("timer_at needs a between pair: " + JSON.stringify(p));
      }
      return (
        "    {step: " +
        p.step +
        ", tS: " +
        num(p.t_s) +
        ", lo: " +
        num(p.between[0]) +
        ", hi: " +
        num(p.between[1]) +
        "},"
      );
    })
    .join("\n");
}

const HEADER_TAIL = ` by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.`;

function header(version) {
  return "// Generated from devpost/control-set.json (" + version + ")" + HEADER_TAIL;
}

// ---------------------------------------------------------------- the data file

function controlSetFile(cs, scenarios, uiScenarios, guideScenarios) {
  const parts = [];
  parts.push(
    header(cs.version) +
      `

/** A low-to-high window on one step's measurement. A fixed value has lo = hi. */
export interface StepRange {
  step: number;
  lo: number;
  hi: number;
}

export interface StepFlag {
  step: number;
  value: boolean;
}

/** The hold timer's value at one session time (the control set's timer_at). */
export interface TimerAt {
  step: number;
  tS: number;
  lo: number;
  hi: number;
}

/**
 * C8: a scenario about what the Lens shows, with no planted path. Its two
 * expectations are prose in the control set, so what is checked is written in
 * Assets/Scripts/Leaf/UiRunner.ts and the prose is printed beside the result.
 */
export interface UiScenarioRun {
  id: string;
  leafId: string;
  title: string;
  side: string;
  mode: string;
  expects: string;
}

/**
 * C9: the next session's extra guide (hold rule 8). It replays the path of the
 * scenario it follows, so the drift it guides on is one the Lens measured, not
 * one typed in. guideStep 0 means no guide is expected.
 */
export interface GuideScenarioRun {
  id: string;
  leafId: string;
  title: string;
  side: string;
  mode: string;
  headAware: boolean;
  /** The scenario whose session is run first, such as "C5". */
  after: string;
  keyframes: number[][];
  endS: number;
  guideStep: number;
  guideDeg: number;
}

/** One scenario run: a planted path, a mode, and what is expected of it. */
export interface ScenarioRun {
  /** The control set's own name for the path, such as "C6a". */
  id: string;
  /** The id LEAF lists it under. */
  leafId: string;
  title: string;
  side: string;
  /** "head-aware" or "timer-only". */
  mode: string;
  headAware: boolean;
  /** [seconds, azimuth, elevation] in the bed frame. */
  keyframes: number[][];
  /** The last keyframe's time: how long the replay lasts. */
  endS: number;
  /** Steps the mode is expected to complete, and to leave incomplete. */
  completes: number[];
  doesNotComplete: number[];
  completeAtS: StepRange[];
  /** The step's timer must still be zero at this session time. */
  timerZeroUntilS: StepRange[];
  stillOffTargetS: StepRange[];
  drifts: StepRange[];
  largestDriftDeg: StepRange[];
  errorAtCompleteDeg: StepRange[];
  /** True where the head must still be moving when the step completes. */
  movingAtComplete: StepFlag[];
  timerAt: TimerAt[];
  /** Null where the control set says nothing about the whole session. */
  sessionComplete: boolean | null;
}
`,
  );

  for (const sc of scenarios) {
    const kf = sc.keyframes
      .map((k) => "  [" + num(k[0]) + ", " + num(k[1]) + ", " + num(k[2]) + "],")
      .join("\n");
    parts.push(`
const ${constName(sc.id)}_KEYFRAMES: number[][] = [
${kf}
];
`);

    for (const mode of MODES) {
      const e = sc.expect[mode.key];
      if (e === undefined) {
        throw new Error(sc.id + " has no " + mode.key + " expectation");
      }
      for (const key of Object.keys(e)) {
        if (KNOWN_KEYS.indexOf(key) < 0) {
          throw new Error(
            sc.id +
              " " +
              mode.key +
              ": expectation key '" +
              key +
              "' is not one this generator knows how to check. Add it to KNOWN_KEYS and to " +
              "Assets/Scripts/Leaf/ScenarioRunner.ts, or the Lens would not be testing it.",
          );
        }
      }
      parts.push(`
export const ${constName(sc.id)}_${mode.upper}: ScenarioRun = {
  id: ${JSON.stringify(sc.id)},
  leafId: ${JSON.stringify(leafId(sc.id, mode))},
  title: ${JSON.stringify(sc.title)},
  side: ${JSON.stringify(sc.side)},
  mode: ${JSON.stringify(mode.slug)},
  headAware: ${mode.key === "head_aware"},
  keyframes: ${constName(sc.id)}_KEYFRAMES,
  endS: ${num(sc.keyframes[sc.keyframes.length - 1][0])},
  completes: [${flags(e.completes, true).join(", ")}],
  doesNotComplete: [${flags(e.completes, false).join(", ")}],
  completeAtS: [
${ranges(e.complete_at_s, true)}
  ],
  timerZeroUntilS: [
${ranges(e.timer_zero_until_s, false)}
  ],
  stillOffTargetS: [
${ranges(e.still_off_target_s, true)}
  ],
  drifts: [
${ranges(e.drifts, false)}
  ],
  largestDriftDeg: [
${ranges(e.largest_drift_deg, true)}
  ],
  errorAtCompleteDeg: [
${ranges(e.error_at_complete_deg, true)}
  ],
  movingAtComplete: [
${flagRows(e.moving_at_complete)}
  ],
  timerAt: [
${timerAtRows(e.timer_at || [])}
  ],
  sessionComplete: ${e.session_complete === undefined ? "null" : e.session_complete === true},
};
`);
    }
  }
  for (const sc of uiScenarios) {
    parts.push(`
export const ${constName(sc.id)}_UI: UiScenarioRun = {
  id: ${JSON.stringify(sc.id)},
  leafId: ${JSON.stringify(uiLeafId(sc.id))},
  title: ${JSON.stringify(sc.title)},
  side: ${JSON.stringify(sc.side)},
  mode: ${JSON.stringify("both-modes")},
  expects: ${JSON.stringify(sc.expect.head_aware)},
};
`);
  }

  for (const sc of guideScenarios) {
    const after = sc.after;
    for (const mode of MODES) {
      const g = sc.expect[mode.key].guide;
      parts.push(`
export const ${constName(sc.id)}_${mode.upper}: GuideScenarioRun = {
  id: ${JSON.stringify(sc.id)},
  leafId: ${JSON.stringify(leafId(sc.id, mode))},
  title: ${JSON.stringify(sc.title)},
  side: ${JSON.stringify(sc.side)},
  mode: ${JSON.stringify(mode.slug)},
  headAware: ${mode.key === "head_aware"},
  after: ${JSON.stringify(after)},
  keyframes: ${constName(after)}_KEYFRAMES,
  endS: ${num(scenarioById(cs, after).keyframes[scenarioById(cs, after).keyframes.length - 1][0])},
  guideStep: ${g === null ? 0 : g.step},
  guideDeg: ${g === null ? 0 : g.drift_deg},
};
`);
    }
  }

  return parts.join("\n").replace(/\n{3,}/g, "\n\n") + "\n";
}

function scenarioById(cs, id) {
  const sc = cs.scenarios.find((s) => s.id === id);
  if (!sc) {
    throw new Error("no scenario " + id + " in " + CONTROL_SET);
  }
  return sc;
}

function uiLeafId(id) {
  return "otohome-" + id.toLowerCase() + "-ui";
}

/** C6a becomes C6A, so the constant reads as a constant. */
function constName(id) {
  return id.toUpperCase();
}

function className(id, mode) {
  return "Otohome" + id.charAt(0).toUpperCase() + id.slice(1) + mode.camel + "Scenario";
}

function uiClassName(id) {
  return "Otohome" + id.charAt(0).toUpperCase() + id.slice(1) + "SafetyScenario";
}

function leafId(id, mode) {
  return "otohome-" + id.toLowerCase() + "-" + mode.slug;
}

// ---------------------------------------------------------------- the scenarios

function scenarioFile(cs, sc, mode) {
  return (
    header(cs.version) +
    `
//
// ${sc.id}, ${mode.slug}: ${sc.title}
// ${num(sc.keyframes[sc.keyframes.length - 1][0])} s of planted path, played at the replay speed in ScenarioRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ${constName(sc.id)}_${mode.upper} } from "../OtohomeControlSet";
import { runControlSetScenario } from "../ScenarioRunner";

@component
export class ${className(sc.id, mode)} extends Scenario {
  async run(): Promise<void> {
    await runControlSetScenario(${constName(sc.id)}_${mode.upper});
  }
}
`
  );
}

function uiScenarioFile(cs, sc) {
  return (
    header(cs.version) +
    `
//
// ${sc.id}, both modes: ${sc.title}
// Expected: ${sc.expect.head_aware}
// What is checked is in Assets/Scripts/Leaf/UiRunner.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ${constName(sc.id)}_UI } from "../OtohomeControlSet";
import { runSafetyStopScenario } from "../UiRunner";

@component
export class ${uiClassName(sc.id)} extends Scenario {
  async run(): Promise<void> {
    await runSafetyStopScenario(${constName(sc.id)}_UI);
  }
}
`
  );
}

function guideScenarioFile(cs, sc, mode) {
  const g = sc.expect[mode.key].guide;
  return (
    header(cs.version) +
    `
//
// ${sc.id}, ${mode.slug}: ${sc.title}
// Session 1 replays ${sc.after}; the guide expected in session 2 is ${
      g === null ? "none" : "step " + g.step + " at " + g.drift_deg + " degrees"
    }.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ${constName(sc.id)}_${mode.upper} } from "../OtohomeControlSet";
import { runNextSessionScenario } from "../UiRunner";

@component
export class ${className(sc.id, mode)} extends Scenario {
  async run(): Promise<void> {
    await runNextSessionScenario(${constName(sc.id)}_${mode.upper});
  }
}
`
  );
}

function indexFile(cs, scenarios, uiScenarios, guideScenarios) {
  const imports = [];
  const rows = [];
  const row = (id, cls) =>
    "    {\n      id: " +
    JSON.stringify(id) +
    ",\n      typename: " +
    cls +
    ".getTypeName(),\n    },";
  for (const sc of scenarios) {
    for (const mode of MODES) {
      const cls = className(sc.id, mode);
      imports.push('import { ' + cls + ' } from "./Scenarios/' + cls + '";');
      rows.push(row(leafId(sc.id, mode), cls));
    }
  }
  for (const sc of uiScenarios) {
    const cls = uiClassName(sc.id);
    imports.push('import { ' + cls + ' } from "./Scenarios/' + cls + '";');
    rows.push(row(uiLeafId(sc.id), cls));
  }
  for (const sc of guideScenarios) {
    for (const mode of MODES) {
      const cls = className(sc.id, mode);
      imports.push('import { ' + cls + ' } from "./Scenarios/' + cls + '";');
      rows.push(row(leafId(sc.id, mode), cls));
    }
  }
  for (const hand of HAND_WRITTEN) {
    imports.push("import { " + hand.cls + ' } from "' + hand.from + '";');
    rows.push(row(hand.id, hand.cls));
  }
  return (
    header(cs.version) +
    `
//
// Every path scenario of the control set, in both modes; C8 (the safety stop)
// and C9 (the next session's extra guide); and the hand-written scenarios that
// hold a frame for a screenshot. C10 (my recorded session) is not here.

import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
${imports.join("\n")}

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
${rows.join("\n")}
  ];
}
`
  );
}

// ---------------------------------------------------------------- writing

const cs = JSON.parse(readFileSync(CONTROL_SET, "utf8"));
const scenarios = WANTED.map((id) => {
  const sc = scenarioById(cs, id);
  if (sc.kind !== "path") {
    throw new Error(id + " is kind '" + sc.kind + "', not a path");
  }
  return sc;
});

const uiScenarios = UI_WANTED.map((id) => {
  const sc = scenarioById(cs, id);
  if (sc.kind !== "ui") {
    throw new Error(id + " is kind '" + sc.kind + "', not ui");
  }
  return sc;
});

const guideScenarios = GUIDE_WANTED.map((id) => {
  const sc = scenarioById(cs, id);
  if (sc.kind !== "next_session") {
    throw new Error(id + " is kind '" + sc.kind + "', not next_session");
  }
  if (WANTED.indexOf(sc.after) < 0) {
    throw new Error(id + " follows " + sc.after + ", which is not a generated path scenario");
  }
  return sc;
});

const files = new Map();
files.set(
  join(LEAF_DIR, "OtohomeControlSet.ts"),
  controlSetFile(cs, scenarios, uiScenarios, guideScenarios),
);
files.set(
  join(LEAF_DIR, "LeafIndex.ts"),
  indexFile(cs, scenarios, uiScenarios, guideScenarios),
);
for (const sc of scenarios) {
  for (const mode of MODES) {
    files.set(
      join(SCENARIO_DIR, className(sc.id, mode) + ".ts"),
      scenarioFile(cs, sc, mode),
    );
  }
}
for (const sc of uiScenarios) {
  files.set(join(SCENARIO_DIR, uiClassName(sc.id) + ".ts"), uiScenarioFile(cs, sc));
}
for (const sc of guideScenarios) {
  for (const mode of MODES) {
    files.set(
      join(SCENARIO_DIR, className(sc.id, mode) + ".ts"),
      guideScenarioFile(cs, sc, mode),
    );
  }
}

const check = process.argv.includes("--check");
const stale = [];
for (const [path, text] of files) {
  const had = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (had === text) {
    continue;
  }
  stale.push(path);
  if (!check) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text, "utf8");
  }
}

// A scenario file left behind by an earlier run is still compiled by Lens
// Studio, and still imports names the generator has moved or renamed, so it
// goes. Only files whose name ends in Scenario.ts are ever swept, and in the
// Scenarios directory, which the generator owns outright, every file is. A
// hand-written scenario the generator registers is never swept, whatever it is
// called: the generator knowing about a file is the opposite of it being left
// over.
const keep = new Set(
  HAND_WRITTEN.map((h) => join(LEAF_DIR, h.from.replace(/^\.\//, "") + ".ts")),
);
const orphans = [];
for (const dir of [LEAF_DIR, SCENARIO_DIR]) {
  if (!existsSync(dir)) {
    continue;
  }
  for (const name of readdirSync(dir)) {
    const base = name.endsWith(".meta") ? name.slice(0, -5) : name;
    if (!base.endsWith(".ts")) {
      continue;
    }
    if (dir === LEAF_DIR && !base.endsWith("Scenario.ts")) {
      continue;
    }
    if (keep.has(join(dir, base))) {
      continue;
    }
    if (!files.has(join(dir, base))) {
      orphans.push(join(dir, name));
      if (!check) {
        rmSync(join(dir, name));
      }
    }
  }
}

const rel = (p) => p.slice(ROOT.length + 1).split("\\").join("/");

if (check) {
  if (stale.length === 0 && orphans.length === 0) {
    console.log(files.size + " generated files are current with devpost/control-set.json");
    process.exit(0);
  }
  for (const p of stale) {
    console.log("OUT OF DATE  " + rel(p));
  }
  for (const p of orphans) {
    console.log("LEFT OVER    " + rel(p));
  }
  console.log("");
  console.log("Run: node tests/tools/gen-controlset.mjs");
  process.exit(1);
}

console.log(
  "wrote " +
    stale.length +
    " of " +
    files.size +
    " files from devpost/control-set.json (" +
    cs.version +
    ")",
);
for (const p of orphans) {
  console.log("removed " + rel(p));
}
for (const sc of scenarios) {
  console.log(
    "  " +
      sc.id.padEnd(4) +
      sc.side.padEnd(6) +
      String(sc.keyframes.length).padStart(4) +
      " keyframes, " +
      num(sc.keyframes[sc.keyframes.length - 1][0]).padStart(7) +
      " s",
  );
}
