// Checks the layer the hold rule does not cover: every word the Lens shows,
// what it remembers between sessions, and the ring record's geometry.
//
//   node tests/unit/words.test.mjs
//
// Six checks, in order:
//   1. Every line of every card in Assets/Scripts/Logic/Words.ts appears, word
//      for word, in devpost/visual-spec.md. That file is the authority; this is
//      the reading of it against the Lens.
//   2. The left-ear instructions are the right-ear ones with left and right
//      swapped, which is all visual-spec.md section 8 says about them.
//   3. Assets/Scripts/Logic/Memory.ts round-trips, refuses what it cannot read,
//      and counts the sessions and the next session's time.
//   4. Assets/Scripts/Logic/RecordRing.ts puts each position's quarter where
//      visual-spec.md section 10 says it sits, and draws held, drifted and
//      missed differently, and the card's record stays inside its column.
//   5. A damaged store never stops the Lens: a null day, a null session, a
//      field of the wrong type and a version this build does not know each
//      leave as much of the memory readable as can be read.
//   6. The day is the local calendar day, and a safety stop holds: for the
//      rest of that day after an emergency or clinician "Yes", and until the
//      setup is done again after a lying-flat "Yes" (clinical-spec.md 2.1,
//      2.3).
//
// Exits non-zero on any mismatch.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  FLAT_QUESTION,
  SAFETY_1,
  SAFETY_2,
  SETUP,
  SETUP_ROWS,
  SPIN_QUESTION,
  STOPPED,
  STOP_CLINICIAN,
  STOP_EMERGENCY,
  STOP_FLAT,
  HELD_SUBTITLE,
  LINE_DONE,
  LINE_GUIDE,
  LINE_HOLD_STILL,
  LINE_MOVED,
  RECORD_KEY,
  RECORD_KEY_WORDS,
  STOP_CARD_IDS,
  WEEK_CARD,
  driftRow,
  instructionsFor,
  nextSessionRow,
  recordButtons,
  recordCard,
  secondsLeftLine,
  sessionRow,
  sessionsEndCard,
  stopCardById,
} from "../../Assets/Scripts/Logic/Words.ts";
import {
  Store,
  decode,
  emptyMemory,
  encode,
  flatQuestionDue,
  lastSession,
  localDay,
  moreToday,
  nextSessionTime,
  recordDays,
  sessionIndex,
  sessionsToday,
  stopHolding,
} from "../../Assets/Scripts/Logic/Memory.ts";
import {
  DIM,
  DRIFT,
  INK,
  KEY_COLOURS,
  RECORD_DAYS_SHOWN,
  heldCount,
  keyMark,
  lastDays,
  recordDrawing,
  recordDrawingFitted,
} from "../../Assets/Scripts/Logic/RecordRing.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const VISUAL = readFileSync(join(ROOT, "devpost", "visual-spec.md"), "utf8");

let failures = 0;
let checks = 0;

function fail(message) {
  failures += 1;
  console.log("  FAIL " + message);
}

function ok(message) {
  console.log("  ok   " + message);
}

function is(got, want, what) {
  checks += 1;
  if (got !== want) {
    fail(what + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }
}

function isTrue(value, what) {
  checks += 1;
  if (value !== true) {
    fail(what);
  }
}

/** The spec's own text, with the line breaks it wraps at taken out. */
const SPEC = VISUAL.replace(/\s+/g, " ");

function inSpec(text, what) {
  checks += 1;
  if (SPEC.indexOf(text.replace(/\s+/g, " ")) < 0) {
    fail(what + ": visual-spec.md does not carry " + JSON.stringify(text));
  }
}

// ---------------------------------------------------------------- 1. the cards

console.log("every card's words against devpost/visual-spec.md");

const CARDS = [
  SAFETY_1,
  STOP_EMERGENCY,
  SAFETY_2,
  STOP_CLINICIAN,
  FLAT_QUESTION,
  STOP_FLAT,
  SETUP,
  // The programme's end. tests/unit/programme.test.mjs checks what these do.
  SPIN_QUESTION,
  sessionsEndCard("27 December"),
  WEEK_CARD,
];

for (const card of CARDS) {
  inSpec(card.title, card.id + " title");
  if (card.lead !== "") {
    inSpec(card.lead, card.id + " lead");
  }
  if (card.action !== "") {
    inSpec(card.action, card.id + " action");
  }
  if (card.body !== "") {
    inSpec(card.body, card.id + " body");
  }
  for (const item of card.list) {
    inSpec(item, card.id + " list item");
  }
  for (const button of card.buttons) {
    inSpec(button.label, card.id + " button");
  }
}

// The stop cards are the only framed ones (visual-spec.md 9, CHARTER law 28).
for (const card of CARDS) {
  const framed = card.id.indexOf("stop-") === 0;
  is(card.framed, framed, card.id + " framed");
}

// Equal weight means the same two answers, in the same order, on both screens.
is(
  JSON.stringify(SAFETY_1.buttons),
  JSON.stringify(SAFETY_2.buttons),
  "both safety screens carry the same two answers",
);
is(SAFETY_1.list.length, 6, "screen 1 lists six signs");
is(SAFETY_2.list.length, 6, "screen 2 lists six signs");

for (const row of SETUP_ROWS) {
  inSpec(row.label, "setup row label");
  for (const value of row.values) {
    checks += 1;
    if (row.values.indexOf(value) < 0) {
      fail("setup row value");
    }
  }
}
is(SETUP_ROWS[1].defaultValue, "3", "three sessions a day is the default");

// The record's own wording.
inSpec(HELD_SUBTITLE, "the record's subtitle");
inSpec(RECORD_KEY, "the record's key");
is(RECORD_KEY_WORDS.join(", "), RECORD_KEY, "the key's three words are the key");
is(RECORD_KEY_WORDS.length, KEY_COLOURS.length, "every key word has a mark of its own");
inSpec(sessionRow(2, 3).value, "the session row");
inSpec(driftRow(4, 1, 12).value, "the drift row");
inSpec(driftRow(4, 1, 12).label, "the drift row's label");
inSpec(driftRow(0, 0, 0).label, "the no-drift row label");
inSpec(driftRow(0, 0, 0).value, "the no-drift row value");
inSpec(nextSessionRow("2:00 p.m.").label, "the next-session row");
for (const button of recordButtons("2:00 p.m.")) {
  inSpec(button.label, "a record button");
}

// Only the position's name is drawn in Alizarin, and it opens the value.
is(driftRow(4, 1, 12).name, "Position 4", "the drifted row names the position");
is(driftRow(4, 1, 12).value.indexOf("Position 4"), 0, "and the value opens with it");
is(driftRow(0, 0, 0).name, "", "a session with no drift names nothing");

// "once" is only right when it happened once.
is(driftRow(4, 2, 12).label, "Drifted twice, then held", "twice is twice");
is(driftRow(4, 5, 12).label, "Drifted 5 times, then held", "and past that it says how many");

// Past the last session of the day the record says so, rather than "4 of 3".
is(sessionRow(3, 3).value, "Session 3 of 3 today, the day is done", "the last of the day");
is(sessionRow(4, 3).value, "Session 3 of 3 today, the day is done", "and never 4 of 3");
is(sessionRow(1, 2).value, "Session 1 of 2 today", "two a day counts to two");

// "Skip ahead" stands in for the clock, and only inside Lens Studio.
is(recordCard("2:00 p.m.", true).buttons.length, 2, "the editor carries Skip ahead");
is(recordCard("2:00 p.m.", false).buttons.length, 1, "the glasses carry only Done for now");
is(
  recordCard("2:00 p.m.", false).buttons[0].label,
  "Done for now",
  "and that one is Done for now",
);

// The lines.
inSpec(LINE_HOLD_STILL, "the Hold still line");
inSpec(LINE_MOVED, "the Moved line");
inSpec(LINE_DONE, "the Done line");
inSpec(LINE_GUIDE, "the extra guide's line");
inSpec(secondsLeftLine(12), "the counting line");
is(secondsLeftLine(1), "1 second left.", "one second is not plural");
is(secondsLeftLine(11.4), "12 seconds left.", "the seconds left round up");
is(secondsLeftLine(0.2), "1 second left.", "the count never reads zero");

// Stopped is the Lens's own card, not one the spec draws; its button is not a
// line of visual-spec.md, so only its shape is checked here.
is(STOPPED.buttons.length, 1, "the Stopped card carries one button");
is(STOPPED.framed, false, "Stopped is not a stop screen, so it is not framed");

if (failures === 0) {
  ok("every title, lead, list item, body and button label is visual-spec.md's own");
}

// ---------------------------------------------------------------- 2. the ear

console.log("the left ear is the right ear's instructions, swapped");

const right = instructionsFor("right");
const left = instructionsFor("left");
is(right.length, 5, "five steps");
is(left.length, 5, "five steps");
for (let i = 0; i < right.length; i += 1) {
  const swapped = right[i]
    .replace(/right/g, " ")
    .replace(/left/g, "right")
    .replace(/ /g, "left");
  is(left[i], swapped, "step " + (i + 1) + " mirrored");
}
for (const line of right) {
  inSpec(line, "a right-ear instruction");
}
ok("five steps each way, and every right-ear line is visual-spec.md's own");

// ---------------------------------------------------------------- 3. memory

console.log("what the Lens remembers between sessions");

const held = (a, b, c, d) => [a, b, c, d];
const session = (flags, pos, deg, count = 1, guideStep = pos, guideDeg = Math.round(deg)) => ({
  held: flags,
  driftPosition: pos,
  driftCount: pos === 0 ? 0 : count,
  driftDeg: deg,
  guideStep: guideStep,
  guideDeg: guideDeg,
});

const m = emptyMemory();
m.ear = "left";
m.sessionsADay = 4;
m.setupDone = true;
m.flatAskedOnDay = 7;
m.days = [{ day: 7, sessions: [session(held(true, true, true, false), 3, 21.4)] }];
const back = decode(encode(m));
is(JSON.stringify(back), JSON.stringify(m), "a memory survives being written and read");

is(JSON.stringify(decode("not json")), JSON.stringify(emptyMemory()), "unreadable text is forgotten");
is(JSON.stringify(decode("")), JSON.stringify(emptyMemory()), "nothing stored is an empty memory");
is(decode(JSON.stringify({ version: 1, sessionsADay: 7 })).sessionsADay, 3, "7 a day is not a choice");

// A plain map stands in for the store, as the Lens's GeneralDataStore does.
const backing = new Map();
const store = new Store({
  has: (k) => backing.has(k),
  getString: (k) => backing.get(k),
  putString: (k, v) => backing.set(k, v),
});
is(store.persists, true, "a store with a backing map persists");
store.setup("left", 2);
store.markFlatAsked(3);
store.add(3, session(held(true, true, true, true), 0, 0));
const reread = new Store({
  has: (k) => backing.has(k),
  getString: (k) => backing.get(k),
  putString: (k, v) => backing.set(k, v),
});
is(reread.current.ear, "left", "the ear was kept");
is(reread.current.sessionsADay, 2, "the sessions a day were kept");
is(sessionsToday(reread.current, 3).length, 1, "one session today");
is(sessionIndex(reread.current, 3), 2, "the next session is the second of the day");
is(sessionIndex(reread.current, 4), 1, "tomorrow starts again at one");
is(flatQuestionDue(reread.current, 3), false, "the lying-flat question is not asked twice in a day");
is(flatQuestionDue(reread.current, 4), true, "it is asked again the next day");
is(recordDays(reread.current).length, 1, "the record draws one day");
is(lastSession(reread.current).driftPosition, 0, "the last session had no drift");

const nowhere = new Store(null);
is(nowhere.persists, false, "no backing store says so");
nowhere.setup("right", 3);
is(nowhere.current.setupDone, true, "and still works for the run it is in");

is(nextSessionTime(3, 1), "2:00 p.m.", "after the first of three, the next is 2:00 p.m.");
is(nextSessionTime(3, 2), "7:00 p.m.", "then 7:00 p.m.");
is(nextSessionTime(3, 3), "9:00 a.m. tomorrow", "after the last, the next is tomorrow's first");
is(nextSessionTime(2, 1), "5:00 p.m.", "two a day");
is(nextSessionTime(4, 1), "12:00 p.m.", "four a day");
is(moreToday(3, 2), true, "a third is still due");
is(moreToday(3, 3), false, "after three, none");
ok("the memory round-trips, refuses what it cannot read, and counts the day");

// ---------------------------------------------------------------- 4. the record

console.log("the ring record against visual-spec.md section 10");

const SIZE = 54;
const allHeld = [[session(held(true, true, true, true), 0, 0)]];
const one = recordDrawing(allHeld, SIZE, "right");
is(one.strokes.length, 4, "four held quarters, one stroke each");
is(one.strokes.filter((s) => s.colour === INK).length, 4, "the latest session is Stone");
is(one.labels.length, 4, "a numeral outside each quarter");
is(JSON.stringify(one.labels.map((l) => l.text)), '["1","2","3","4"]', "numbered 1 to 4");
is(heldCount(allHeld[0][0]), 4, "four of four");

/** Where a quarter sits, as the mean of its points. */
function corner(drawing, index) {
  const pts = drawing.strokes[index].points;
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p[0];
    y += p[1];
  }
  return [x / pts.length, y / pts.length];
}

// Right ear: 1 lower right, 2 upper right, 3 upper left, 4 lower left.
const want = [
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
];
for (let i = 0; i < 4; i += 1) {
  const [x, y] = corner(one, i);
  isTrue(
    Math.sign(x) === want[i][0] && Math.sign(y) === want[i][1],
    "right ear position " + (i + 1) + " sits at (" + x.toFixed(1) + ", " + y.toFixed(1) + ")",
  );
}

// Left ear: which quarter each position sits in is mirrored. The ring itself
// is not: it is "a little lopsided, all in the same way, like the growth rings
// of an ear stone", and that lopsidedness is the same whichever ear it is.
const mirrored = recordDrawing(allHeld, SIZE, "left");
for (let i = 0; i < 4; i += 1) {
  const [x, y] = corner(mirrored, i);
  isTrue(
    Math.sign(x) === -want[i][0] && Math.sign(y) === want[i][1],
    "left ear position " + (i + 1) + " sits across from the right ear's",
  );
}

// A drifted quarter is broken in two and drawn in Alizarin; a position not
// reached becomes heavy dots in Stone dim.
const mixed = [[session(held(true, true, false, true), 2, 30)]];
const drawn = recordDrawing(mixed, SIZE, "right");
is(drawn.strokes.filter((s) => s.colour === DRIFT).length, 2, "the drifted quarter is broken in two");
isTrue(
  drawn.strokes.filter((s) => s.colour === DIM && s.points.length === 1).length > 2,
  "the position not reached is heavy dots",
);
is(drawn.strokes.filter((s) => s.colour === INK).length, 2, "the two plain quarters stay Stone");
is(heldCount(mixed[0][0]), 3, "three of four");

// Two sessions: the latest is thicker, and the earlier one is Stone dim.
const twoDays = [
  [session(held(true, true, true, true), 0, 0)],
  [session(held(true, true, true, true), 0, 0)],
];
const grown = recordDrawing(twoDays, SIZE, "right");
is(grown.strokes.length, 8, "two whole rings");
is(grown.strokes.filter((s) => s.colour === INK).length, 4, "only the latest is Stone");
is(grown.strokes.filter((s) => s.colour === DIM).length, 4, "the earlier one is Stone dim");
isTrue(
  grown.strokes[4].width > grown.strokes[0].width,
  "the latest ring is drawn half again as thick",
);
isTrue(grown.span > one.span, "the record grows outward with every session");

// The card's own record: at most the last three days, and never wider than
// the column it is drawn in. Three a day for a week is about 49 cm of rings
// after three days alone, which would run over the rows beside it.
const week = [];
for (let d = 0; d < 7; d += 1) {
  week.push([
    session(held(true, true, true, true), 0, 0),
    session(held(true, true, true, true), 0, 0),
    session(held(true, true, true, true), 0, 0),
  ]);
}
is(lastDays(week, RECORD_DAYS_SHOWN).length, 3, "three days of rings at most");
is(lastDays(week, RECORD_DAYS_SHOWN)[2], week[6], "and they are the last three");
is(lastDays([week[0]], RECORD_DAYS_SHOWN).length, 1, "fewer days than that are all drawn");

const COLUMN = 23;
isTrue(
  recordDrawing(week.slice(4), SIZE, "right").span > COLUMN,
  "three days of three sessions would run past the column at full size",
);
const fitted = recordDrawingFitted(week, SIZE, "right", COLUMN);
isTrue(fitted.span <= COLUMN + 1e-6, "fitted, it stays inside the column: " + fitted.span.toFixed(1));
is(fitted.strokes.filter((s) => s.colour === INK).length, 4, "the latest session is still Stone");
const small = recordDrawingFitted(allHeld, SIZE, "right", COLUMN);
is(
  small.span,
  recordDrawing(allHeld, SIZE, "right").span,
  "a record that already fits is not shrunk",
);

// The key's marks are the record's own: a line, a broken line, and dots.
is(keyMark(INK, 1.3, 0.8).length, 1, "held is one line");
is(keyMark(DRIFT, 1.3, 0.8).length, 2, "drifted is that line broken in two");
isTrue(keyMark(DRIFT, 1.3, 0.8)[0].width > 0.8, "and a little heavier, as the record draws it");
isTrue(
  keyMark(DIM, 1.3, 0.8).length >= 3 && keyMark(DIM, 1.3, 0.8)[0].points.length === 1,
  "missed is dots",
);
ok("each position's quarter sits where its ring sat, and held, drifted and missed differ");

// ---------------------------------------------------------------- 5. damage

console.log("a damaged store still leaves a Lens that runs");

const good = session(held(true, false, true, true), 3, 14.2);
const damaged = {
  version: 1,
  ear: "left",
  sessionsADay: 2,
  setupDone: true,
  flatAskedOnDay: 5,
  days: [
    null,
    { day: 5, sessions: [good, null, "not a session"] },
    { day: "not a day", sessions: [good] },
    { day: 6, sessions: null },
    { day: 7, sessions: [{ held: "all of them", driftPosition: 99, driftDeg: "a lot" }] },
  ],
};
const kept = decode(JSON.stringify(damaged));
is(kept.ear, "left", "a damaged store keeps the ear");
is(kept.sessionsADay, 2, "and the sessions a day");
is(kept.setupDone, true, "and that the setup was done");
is(kept.days.length, 3, "the two days that cannot be read at all are dropped");
is(kept.days[0].day, 5, "the first day that can be read is kept");
is(kept.days[0].sessions.length, 1, "and only the session in it that reads as one");
is(kept.days[1].sessions.length, 0, "a day whose sessions are not a list keeps none");
is(kept.days[2].sessions[0].driftPosition, 0, "a position outside 1 to 4 is no position");
is(kept.days[2].sessions[0].driftDeg, 0, "and degrees that are not a number are none");
is(
  JSON.stringify(kept.days[2].sessions[0].held),
  "[false,false,false,false]",
  "held that is not a list of flags is nothing held",
);

// Nothing here throws, whatever is in the store: this runs inside onAwake,
// before the Lens has drawn anything at all.
for (const text of ["{", "[]", "null", "true", '{"version":1,"days":"no"}', '{"days":[[]]}']) {
  checks += 1;
  try {
    decode(text);
  } catch (e) {
    fail("decode threw on " + JSON.stringify(text) + ": " + e);
  }
}
const angry = new Store({
  has: () => {
    throw new Error("the store is gone");
  },
  getString: () => "",
  putString: () => undefined,
});
is(angry.current.setupDone, false, "a store that throws when it is read is an empty memory");

// A version this build does not know still gives up the clinician's setup.
const older = decode(JSON.stringify({ version: 99, ear: "left", sessionsADay: 4, setupDone: true }));
is(older.ear, "left", "an unknown version keeps the ear");
is(older.sessionsADay, 4, "and the sessions a day");
is(older.setupDone, true, "and that the setup was done");
is(older.days.length, 0, "but not the record, whose shape is what a version changes");
is(older.flatAskedOnDay, -1, "and the lying-flat question is asked again today");
ok("a null day, a null session, a wrong type and an unknown version are all survivable");

// ---------------------------------------------------------------- 6. the day

console.log("the local day, and a safety stop that holds");

// The day is the local calendar day, not the UTC one. Ten at night in Ontario
// is already tomorrow in UTC, and the question and the stop are about the
// person's own day.
const evening = new Date(2026, 10, 27, 22, 30, 0);
const nextMorning = new Date(2026, 10, 28, 7, 0, 0);
const sameNight = new Date(2026, 10, 27, 23, 59, 0);
is(localDay(sameNight), localDay(evening), "two sessions the same evening are the same day");
is(localDay(nextMorning), localDay(evening) + 1, "the next morning is the next day");
is(
  localDay(new Date(2026, 10, 27, 0, 0, 0)),
  localDay(new Date(2026, 10, 27, 23, 59, 59)),
  "a local day runs from midnight to midnight wherever the person is",
);

// Every stop card the memory may name is a card the Lens can show again.
for (const id of STOP_CARD_IDS) {
  isTrue(stopCardById(id) !== null, "the Lens can show " + id + " again");
  is(decode(JSON.stringify({ version: 1, stopCard: id, stopDay: 4 })).stopCard, id, id + " is kept");
}
is(stopCardById("stop-nothing"), null, "a card that is not a stop card is not one");
is(
  decode(JSON.stringify({ version: 1, stopCard: "anything", stopDay: 4 })).stopCard,
  "",
  "a stored stop that is not one of the three is no stop",
);

const stopped = new Map();
const io = {
  has: (k) => stopped.has(k),
  getString: (k) => stopped.get(k),
  putString: (k, v) => stopped.set(k, v),
};
const clinic = new Store(io);
clinic.setup("right", 3);
is(stopHolding(clinic.current, 10), "", "nothing stops a session before an answer");

// "Yes" on the second safety screen: the rest of the day, and no longer.
clinic.stopForDay("stop-clinician", 10);
is(stopHolding(clinic.current, 10), "stop-clinician", "the stop holds for the rest of that day");
is(stopHolding(new Store(io).current, 10), "stop-clinician", "and it survives a restart");
is(stopHolding(clinic.current, 11), "", "the next day the safety screens come back");

// "Yes" to the lying-flat question: until the setup is done again.
const flat = new Store(io);
flat.stopUntilSetupDone("stop-flat", 10);
is(stopHolding(flat.current, 10), "stop-flat", "the lying-flat stop holds that day");
is(stopHolding(flat.current, 40), "stop-flat", "and a month later");
is(stopHolding(new Store(io).current, 40), "stop-flat", "and across a restart");
flat.setup("right", 3);
is(stopHolding(flat.current, 40), "", "doing the setup again is what lifts it");
is(flat.current.stopCard, "", "and the stop is forgotten with it");
ok("the day is the local one, and each stop holds for exactly as long as it should");

// ---------------------------------------------------------------- the verdict

console.log("");
console.log(checks + " comparisons, " + failures + " failures");
if (failures > 0) {
  console.log("the words, the memory or the record have drifted from the spec");
  process.exit(1);
}
console.log("the words, the memory and the record hold");
