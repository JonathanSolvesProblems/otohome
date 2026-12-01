// Finds the recorded session that control-set scenario C10 is built from.
//
// C10 is my own Epley, recorded with a phone on my forehead and replayed through
// the Lens one step at a time. tools/headpath/analyze_session.py turns the
// phyphox export into a folder named <recording>-headpath, and
// tools/holdrule/replay_session.py writes replay.json into it: one scenario per
// step, with the decisions expected of the head-aware rule and of the plain
// timer. tests/tools/gen-controlset.mjs and tests/tools/leaf-results.mjs both
// read it through this file, so the session one generates from is the session
// the other reports.
//
// Which folder:
//   --session FOLDER   that folder, wherever it is
//   otherwise          the newest results/session/*-headpath that holds a
//                      replay.json, or none
//
// "Newest" is the folder whose name sorts last. A phyphox export is named by
// its date and time, so that is the latest recording, and unlike a file's
// modification time it is the same on every machine and in a fresh clone,
// which is what lets `gen-controlset.mjs --check` run in CI.
//
// A stand-in is never mine. A folder outside results/session, or a recording
// with make_synthetic.py's truth file beside it, is marked as a stand-in, and
// everything generated or reported from it says so.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

const SUFFIX = "-headpath";

/** Every key a step's expectation may carry, per mode. Anything else stops the build. */
export const RECORDED_KEYS = {
  head_aware: ["completes", "timer_s", "still_off_target_s"],
  timer_only: ["completes"],
};

function fail(text) {
  throw new Error(text);
}

/** The folders under results/session that hold a replay.json, oldest name first. */
export function sessionFolders(root) {
  const base = join(root, "results", "session");
  if (!existsSync(base)) {
    return [];
  }
  return readdirSync(base)
    .filter((name) => name.endsWith(SUFFIX) && existsSync(join(base, name, "replay.json")))
    .sort()
    .map((name) => join(base, name));
}

/**
 * True where the session is not a recording of mine: it sits outside
 * results/session, or the recording it was analysed from has a truth file
 * beside it, which only tools/headpath/make_synthetic.py writes.
 */
function isStandIn(root, folder) {
  const home = join(root, "results", "session");
  const inside = relative(home, folder);
  if (inside.startsWith("..") || inside.includes(":") || inside.split(sep).length !== 1) {
    return true;
  }
  const stem = basename(folder).slice(0, -SUFFIX.length);
  for (const name of readdirSync(dirname(folder))) {
    if (name.startsWith(stem) && name.endsWith(".truth.json")) {
      return true;
    }
  }
  return false;
}

function checkScenario(sc, where) {
  if (typeof sc.id !== "string" || !/^C10\.[1-5]$/.test(sc.id)) {
    fail(where + ": a scenario id of " + JSON.stringify(sc.id) + ", expected C10.1 to C10.5");
  }
  if (sc.kind !== "path") {
    fail(where + " " + sc.id + ": kind " + JSON.stringify(sc.kind) + ", expected path");
  }
  if (sc.side !== "right" && sc.side !== "left") {
    fail(where + " " + sc.id + ": side " + JSON.stringify(sc.side));
  }
  if (!Number.isInteger(sc.start_step) || sc.start_step < 1 || sc.start_step > 5) {
    fail(where + " " + sc.id + ": start_step " + JSON.stringify(sc.start_step));
  }
  if (sc.id !== "C10." + sc.start_step) {
    fail(where + " " + sc.id + ": starts at step " + sc.start_step + ", which is not its own");
  }
  if (!Array.isArray(sc.keyframes) || sc.keyframes.length < 2) {
    fail(where + " " + sc.id + ": fewer than two keyframes");
  }
  let last = -Infinity;
  for (const k of sc.keyframes) {
    if (!Array.isArray(k) || k.length !== 3 || !k.every((v) => typeof v === "number" && isFinite(v))) {
      fail(where + " " + sc.id + ": a keyframe that is not [seconds, azimuth, elevation]");
    }
    if (k[0] < last) {
      fail(where + " " + sc.id + ": keyframes out of order at " + k[0] + " s");
    }
    last = k[0];
  }
  if (sc.keyframes[0][0] !== 0) {
    fail(where + " " + sc.id + ": the first keyframe is at " + sc.keyframes[0][0] + " s, not 0");
  }
  const step = String(sc.start_step);
  for (const mode of Object.keys(RECORDED_KEYS)) {
    const e = sc.expect === undefined ? undefined : sc.expect[mode];
    if (e === undefined || e === null || typeof e !== "object") {
      fail(where + " " + sc.id + ": no " + mode + " expectation");
    }
    for (const key of Object.keys(e)) {
      if (RECORDED_KEYS[mode].indexOf(key) < 0) {
        fail(
          where + " " + sc.id + " " + mode + ": expectation key '" + key + "' is not one the Lens " +
            "checks for a recorded step. Add it to RECORDED_KEYS in tests/tools/session.mjs and to " +
            "Assets/Scripts/Leaf/ScenarioRunner.ts, or the Lens would not be testing it.",
        );
      }
      const steps = Object.keys(e[key]);
      if (steps.length !== 1 || steps[0] !== step) {
        fail(where + " " + sc.id + " " + mode + " " + key + ": speaks of steps " + steps.join(", "));
      }
    }
    for (const key of RECORDED_KEYS[mode]) {
      if (e[key] === undefined) {
        fail(where + " " + sc.id + " " + mode + ": no '" + key + "'");
      }
    }
    if (typeof e.completes[step] !== "boolean") {
      fail(where + " " + sc.id + " " + mode + ": completes is not true or false");
    }
  }
  for (const key of ["timer_s", "still_off_target_s"]) {
    const w = sc.expect.head_aware[key][step];
    if (!Array.isArray(w) || w.length !== 2 || !(w[0] <= w[1])) {
      fail(where + " " + sc.id + " head_aware " + key + ": not a [lo, hi] window");
    }
  }
}

/**
 * The session to build C10 from, or null where there is none.
 *
 * Returns the folder, its path from the repository root with forward slashes
 * (which is how generated files and log lines name it), the parsed replay.json,
 * and whether it is a stand-in.
 */
export function findSession(root, argv) {
  const at = argv.indexOf("--session");
  let folder;
  if (at >= 0) {
    if (argv[at + 1] === undefined) {
      fail("--session needs a folder");
    }
    folder = resolve(argv[at + 1]);
    if (!existsSync(join(folder, "replay.json"))) {
      fail(
        folder + " holds no replay.json. Run tools/headpath/analyze_session.py on the recording, " +
          "then tools/holdrule/replay_session.py on the folder it writes.",
      );
    }
  } else {
    const found = sessionFolders(root);
    if (found.length === 0) {
      return null;
    }
    folder = found[found.length - 1];
  }
  const rel = relative(root, folder).split(sep).join("/");
  const where = rel + "/replay.json";
  const replay = JSON.parse(readFileSync(join(folder, "replay.json"), "utf8"));
  if (replay.version !== "replay-v1") {
    fail(where + ": version " + JSON.stringify(replay.version) + ", and this reads replay-v1");
  }
  if (!Array.isArray(replay.scenarios) || !Array.isArray(replay.steps)) {
    fail(where + ": no scenarios or no steps");
  }
  for (const sc of replay.scenarios) {
    checkScenario(sc, where);
  }
  return {
    folder: folder,
    rel: rel,
    replay: replay,
    standIn: isStandIn(root, folder),
  };
}
