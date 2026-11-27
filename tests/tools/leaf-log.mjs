// Pulls the lines that matter out of the Lens Studio log: the Lens's own
// [otohome] prints, the scenario's [otohome-leaf] prints, and the LEAF scenario
// manager's own verdict lines, which are the verdict for a run whose MCP call
// timed out at the transport.
//
//   node tests/tools/leaf-log.mjs                 the whole newest log
//   node tests/tools/leaf-log.mjs --since 16:45   from that clock time on
//   node tests/tools/leaf-log.mjs --last          from the last scenario start
//   node tests/tools/leaf-log.mjs --json          one JSON object per line
//
// The log directory can be given with --dir; the default is where Lens Studio
// on Windows writes it.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const DEFAULT_DIR = join(
  process.env.LOCALAPPDATA || join(process.env.USERPROFILE || "", "AppData", "Local"),
  "Snap",
  "Lens Studio",
  "logs",
);

const KEEP = [
  "[otohome]",
  "[otohome-leaf]",
  "[DefaultLeafScenarioManager]",
  "[LeafPlugin]",
];

export function newestLog(dir = DEFAULT_DIR) {
  const files = readdirSync(dir)
    .filter((f) => f.startsWith("LensStudioLog-") && f.endsWith(".txt"))
    .map((f) => ({ f: join(dir, f), m: statSync(join(dir, f)).mtimeMs }))
    .sort((a, b) => b.m - a.m);
  if (files.length === 0) {
    throw new Error("no Lens Studio log in " + dir);
  }
  return files[0].f;
}

/**
 * One log line, split into its clock time and its body, or null if it is noise.
 * A Lens Studio line carries a C++ source prefix and a script source prefix
 * before the message, so the body starts at the first marker it was kept for.
 */
function parse(line) {
  let cut = -1;
  for (const k of KEEP) {
    const i = line.indexOf(k);
    if (i >= 0 && (cut < 0 || i < cut)) {
      cut = i;
    }
  }
  if (cut < 0) {
    return null;
  }
  const m = /^[A-Z] (\d\d:\d\d:\d\d\.\d\d\d) /.exec(line);
  if (!m) {
    return null;
  }
  return { clock: m[1], body: line.slice(cut) };
}

export function readLines(file, options = {}) {
  const out = [];
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const p = parse(raw);
    if (p === null) {
      continue;
    }
    if (options.since && p.clock < options.since) {
      continue;
    }
    out.push(p);
  }
  if (options.last) {
    for (let i = out.length - 1; i >= 0; i -= 1) {
      if (out[i].body.includes("RUNS:")) {
        return out.slice(i);
      }
    }
  }
  return out;
}

function main() {
  const argv = process.argv.slice(2);
  const arg = (name) => {
    const i = argv.indexOf(name);
    return i < 0 ? null : argv[i + 1];
  };
  const file = arg("--file") || newestLog(arg("--dir") || DEFAULT_DIR);
  const lines = readLines(file, {
    since: arg("--since"),
    last: argv.includes("--last"),
  });
  if (argv.includes("--json")) {
    for (const l of lines) {
      console.log(JSON.stringify(l));
    }
    return;
  }
  console.log("# " + file + " (" + lines.length + " lines kept)");
  for (const l of lines) {
    console.log(l.clock + " " + l.body);
  }
}

if (process.argv[1] && process.argv[1].endsWith("leaf-log.mjs")) {
  main();
}
