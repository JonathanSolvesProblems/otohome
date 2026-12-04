// Checks the lines the Lens says against the spec and against the list the
// clips were made from.
//
//   node tests/unit/voice.test.mjs
//
// Everything shown is also spoken, because the eyes may be shut while the room
// spins (.design/brand/CHARTER.md law 17; devpost/visual-spec.md 7 and the
// Spoken column of 8). The lines are clips made with ElevenLabs text to speech
// from these words, in Assets/Voice. Each has a short
// stable id in Assets/Scripts/Logic/Words.ts, and its clip is the audio asset
// of that name.
//
// Five checks, in order:
//   1. Every spoken line of visual-spec.md section 8 has an id, with the
//      spec's own words: the five steps, "Hold still.", "Ten seconds left.",
//      the Moved line and the extra guide. The guide is the one line that
//      differs, and only by leaving out the number of degrees, which cannot be
//      recorded for every angle.
//   2. Both ears: steps 1 to 4 have a left-ear line that is the right-ear one
//      with left and right swapped, and step 5 is one line for either ear.
//   3. The ids are short, lower-case, unique, and every step of either ear
//      resolves to one.
//   4. No line breaks the voice's rules: no praise, no exclamation mark, no
//      "target", "timer" or "error", nothing about crystals.
//   5. devpost/voice-lines.md is the same list: every id and every word, in
//      the same order, numbered, under one sentence on how to record.
//
// Exits non-zero on any mismatch.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  CALIBRATE_LINE,
  LINE_GUIDE,
  LINE_HOLD_STILL,
  LINE_MOVED,
  SAY_CALIBRATE,
  SAY_GUIDE,
  SAY_HOLD_STILL,
  SAY_MOVED,
  SAY_STEP_5,
  SAY_TEN_SECONDS,
  SPOKEN_LINES,
  instructionSayId,
  instructionsFor,
  spokenLine,
} from "../../Assets/Scripts/Logic/Words.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const VISUAL = readFileSync(join(ROOT, "devpost", "visual-spec.md"), "utf8");
const LIST = readFileSync(join(ROOT, "devpost", "voice-lines.md"), "utf8");

let checks = 0;
let failures = 0;

function is(got, want, what) {
  checks += 1;
  if (got !== want) {
    failures += 1;
    console.log("  FAIL " + what + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }
}

function ok(message) {
  console.log("  ok   " + message);
}

const textOf = (id) => {
  const line = spokenLine(id);
  return line === null ? null : line.text;
};

// ---------------------------------------------------------------- the spec's table

/** Section 8's table, as moment -> { shown, spoken }. */
function specTable() {
  const from = VISUAL.indexOf("## 8. Words");
  const to = VISUAL.indexOf("## 9. Cards");
  if (from < 0 || to < from) {
    throw new Error("visual-spec.md has no section 8 before section 9");
  }
  const rows = new Map();
  for (const raw of VISUAL.slice(from, to).split(/\r?\n/)) {
    if (!raw.startsWith("|")) {
      continue;
    }
    const cells = raw.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length !== 3 || cells[0] === "Moment" || /^-+$/.test(cells[0])) {
      continue;
    }
    rows.set(cells[0], { shown: cells[1], spoken: cells[2] });
  }
  return rows;
}

const table = specTable();

// ---------------------------------------------------------------- 1. the spec

console.log("every spoken line of visual-spec.md section 8 has an id");
{
  is(table.size, 11, "section 8's table has eleven moments");
  for (let step = 1; step <= 5; step += 1) {
    const row = table.get("Step " + step);
    is(row === undefined, false, "the spec has a row for step " + step);
    if (row !== undefined) {
      is(textOf(instructionSayId(step, "right")), row.spoken, "step " + step + ", right ear, as spoken");
      // The shown line is the short form of the same instruction.
      is(instructionsFor("right")[step - 1], row.shown, "step " + step + ", right ear, as shown");
    }
  }
  is(textOf(SAY_HOLD_STILL), table.get("On target, moving").spoken, "Hold still, as spoken");
  is(textOf(SAY_HOLD_STILL), LINE_HOLD_STILL, "and it is the shown line too");
  is(textOf(SAY_MOVED), table.get("Moved").spoken, "the Moved line, as spoken");
  is(LINE_MOVED, table.get("Moved").shown, "the Moved line, as shown");
  // The counting row gives its one spoken line inside a note about the ticks.
  is(
    table.get("Counting").spoken,
    '(ticks only; "Ten seconds left" spoken once at 10)',
    "the spec's note on counting",
  );
  is(textOf(SAY_TEN_SECONDS), "Ten seconds left.", "Ten seconds left, as a sentence");
  // The guide: the spec's words with the number of degrees left out.
  const guide = table.get("Next session, extra guide");
  is(guide.spoken, "Last time you drifted 30 degrees here. Take it slowly.", "the spec's spoken guide");
  is(textOf(SAY_GUIDE), guide.spoken.replace(" 30 degrees", ""), "the recorded guide leaves out the degrees");
  is(textOf(SAY_GUIDE).indexOf(LINE_GUIDE), 0, "and it opens with the line that is shown");
  is(/\d/.test(textOf(SAY_GUIDE)), false, "no number in it, so one recording serves every angle");
  // The calibration line is not in section 8; it is the one line shown before a ring.
  is(textOf(SAY_CALIBRATE), CALIBRATE_LINE, "the calibration line is the line that is shown");
  // The two rows with nothing to say have no line.
  is(table.get("Hold done").spoken, "(chime)", "a hold that is done is a chime, not a line");
  is(table.get("Stop control near the ring").spoken, "", "the Stop control says nothing");

  // Every row with words to say is covered, and nothing else is invented.
  const withWords = [...table.keys()].filter(
    (k) => table.get(k).spoken !== "" && table.get(k).spoken !== "(chime)",
  );
  is(withWords.length, 9, "nine of the spec's moments are spoken");
  // Nine right-ear or either-ear lines, four more for the left ear, and the calibration line.
  is(SPOKEN_LINES.length, 9 + 4 + 1, "fourteen lines in all");
  ok("the five steps, Hold still, Ten seconds left, Moved and the guide are the spec's own words");
}

// ---------------------------------------------------------------- 2. both ears

console.log("both ears");
{
  for (let step = 1; step <= 4; step += 1) {
    const right = textOf(instructionSayId(step, "right"));
    const left = textOf(instructionSayId(step, "left"));
    const swapped = right
      .replace(/right/g, "\u0000")
      .replace(/left/g, "right")
      .replace(/\u0000/g, "left");
    is(left, swapped, "step " + step + ", left ear, is the right ear's with left and right swapped");
    is(left === right, false, "step " + step + " differs between the ears");
    is(instructionSayId(step, "right") === instructionSayId(step, "left"), false, "and has two ids");
  }
  is(instructionSayId(5, "right"), SAY_STEP_5, "step 5 is one line");
  is(instructionSayId(5, "left"), SAY_STEP_5, "for either ear");
  is(/left|right/.test(textOf(SAY_STEP_5)), false, "and names neither side");
  ok("steps 1 to 4 have a line for each ear, and step 5 one for both");
}

// ---------------------------------------------------------------- 3. the ids

console.log("the ids");
{
  const seen = new Set();
  for (const line of SPOKEN_LINES) {
    is(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(line.id), true, line.id + " is lower-case words joined by hyphens");
    is(line.id.length <= 14, true, line.id + " is short");
    is(seen.has(line.id), false, line.id + " is used once");
    seen.add(line.id);
    is(line.text.length > 0 && line.text === line.text.trim(), true, line.id + " has words");
    is(line.when.length > 0, true, line.id + " says when it is said");
    is(spokenLine(line.id), line, line.id + " is found by its id");
  }
  for (const side of ["right", "left"]) {
    for (let step = 1; step <= 5; step += 1) {
      is(spokenLine(instructionSayId(step, side)) !== null, true, "step " + step + ", " + side + " ear, has a line");
    }
  }
  is(spokenLine("no-such-line"), null, "an id that is no line's finds nothing");
  is(
    SPOKEN_LINES.map((l) => l.id).join(" "),
    "calibrate step-1-right step-2-right step-3-right step-4-right step-5 " +
      "step-1-left step-2-left step-3-left step-4-left hold-still ten-seconds moved guide",
    "the ids, in the order they are read aloud",
  );
  ok(SPOKEN_LINES.length + " ids, unique, and every step of either ear resolves to one");
}

// ---------------------------------------------------------------- 4. the voice

console.log("the voice's rules");
{
  // visual-spec.md 8: "Never: praise, exclamation marks, "target", "timer",
  // "error", or any sentence about the crystals moving or clearing."
  const never = ["!", "target", "timer", "error", "crystal", "well done", "great", "good job", "cured"];
  for (const line of SPOKEN_LINES) {
    const words = line.text.toLowerCase();
    for (const bad of never) {
      is(words.indexOf(bad), -1, line.id + ' does not say "' + bad + '"');
    }
    is(/[.]$/.test(line.text), true, line.id + " ends as a sentence does");
    is(line.text.indexOf("—") < 0 && line.text.indexOf("–") < 0, true, line.id + " has no long dash");
  }
  ok("no praise, no exclamation mark, no target, timer or error, nothing about crystals");
}

// ---------------------------------------------------------------- 5. the list

console.log("devpost/voice-lines.md is the same list");
{
  const body = LIST.split(/\r?\n/);
  const numbered = [];
  for (const raw of body) {
    const m = /^(\d+)\. `([^`]+)`: (.+)$/.exec(raw);
    if (m !== null) {
      numbered.push({ n: Number(m[1]), id: m[2], text: m[3] });
    }
  }
  is(numbered.length, SPOKEN_LINES.length, "it lists every line");
  for (let i = 0; i < SPOKEN_LINES.length && i < numbered.length; i += 1) {
    is(numbered[i].n, i + 1, "line " + (i + 1) + " is numbered " + (i + 1));
    is(numbered[i].id, SPOKEN_LINES[i].id, "line " + (i + 1) + "'s id");
    is(numbered[i].text, SPOKEN_LINES[i].text, "line " + (i + 1) + "'s words");
  }
  // One sentence on how to record, above the list: one file, a pause between lines.
  const intro = body.filter(
    (l) => l.trim() !== "" && !l.startsWith("#") && !/^\d+\. /.test(l),
  );
  is(intro.length, 1, "one paragraph above the list");
  if (intro.length === 1) {
    is((intro[0].match(/[.](\s|$)/g) || []).length, 1, "and it is one sentence");
    is(/one file/.test(intro[0]), true, 'it says "one file"');
    is(/pause/.test(intro[0]), true, "and asks for a pause between lines");
  }
  is(LIST.indexOf("—") < 0 && LIST.indexOf("–") < 0, true, "no long dash in the document");
  ok(numbered.length + " lines, numbered, with the ids and the words of Words.ts");
}

console.log("");
console.log(checks + " comparisons, " + failures + " failures");
if (failures > 0) {
  process.exit(1);
}
console.log("every line that is shown has a line to be spoken");
