// Checks that the home sessions are a programme with an end.
//
//   node tests/unit/programme.test.mjs
//
// devpost/clinical-spec.md 2.5 gives the rule: stop the sessions after 24 hours
// without positional vertigo, prompt a return to the clinician after a week
// without clearing, and remind of the reassessment within a month.
// devpost/visual-spec.md section 9, "The programme's end", gives the cards.
//
// Six checks, in order:
//   1. The three cards' words are visual-spec.md's own, none of them is
//      framed, and the question's two answers are the spec's two.
//   2. The days of the programme are counted on the calendar: across a month
//      end and a year end, and by the local day, not the UTC one.
//   3. The follow-up visit is one month after the day of the first session,
//      written as a day and a month, and a month with no such day gives its
//      last one. The year is written whenever the date is not this year's or
//      has passed, and once it has passed the end card says so.
//   4. An ended programme survives the Lens being closed, and is lifted only
//      by the clinician setup done again, which keeps the record and starts
//      the count of days again.
//   5. A store written before any of this existed still loads, with its setup
//      and its records, and the first session's day is its oldest record's.
//   6. The order of the once-a-day cards: nothing on day 1, the question from
//      day 2, the week card after it from day 8, the end card and nothing else
//      once the programme has ended, and a safety stop before all of them.
//
// Exits non-zero on any mismatch.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  ANSWER_CLEAR,
  ANSWER_CLOSE,
  ANSWER_OK,
  ANSWER_SETUP_AGAIN,
  ANSWER_SPINNING,
  SPIN_QUESTION,
  WEEK_CARD,
  datePassed,
  dateWords,
  dayAndMonth,
  sessionsEndCard,
} from "../../Assets/Scripts/Logic/Words.ts";
import {
  MEMORY_KEY,
  OPENS_END,
  OPENS_SAFETY,
  OPENS_SPIN,
  OPENS_STOP,
  OPENS_WEEK,
  Store,
  dateOfDay,
  dayOfDate,
  decode,
  emptyMemory,
  encode,
  followUpDay,
  lastSession,
  localDay,
  monthAfter,
  opensAfterStops,
  opensOn,
  programmeDay,
  recordDays,
  spinQuestionDue,
  stopHolding,
  weekCardDue,
} from "../../Assets/Scripts/Logic/Memory.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SPEC = readFileSync(join(ROOT, "devpost", "visual-spec.md"), "utf8").replace(/\s+/g, " ");

let checks = 0;
let failures = 0;

function is(got, want, what) {
  checks += 1;
  if (got !== want) {
    failures += 1;
    console.log("  FAIL " + what + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }
}

function inSpec(text, what) {
  checks += 1;
  if (SPEC.indexOf(text.replace(/\s+/g, " ")) < 0) {
    failures += 1;
    console.log("  FAIL " + what + ": visual-spec.md does not carry " + JSON.stringify(text));
  }
}

function ok(message) {
  console.log("  ok   " + message);
}

/** A plain map standing in for the Lens's persistent store. */
function backed() {
  const map = new Map();
  return {
    map: map,
    io: {
      has: (k) => map.has(k),
      getString: (k) => map.get(k),
      putString: (k, v) => map.set(k, v),
    },
  };
}

const session = (pos = 0, deg = 0) => ({
  held: [true, true, true, true],
  driftPosition: pos,
  driftCount: pos === 0 ? 0 : 1,
  driftDeg: deg,
  guideStep: pos,
  guideDeg: Math.round(deg),
});

// ---------------------------------------------------------------- 1. the cards

console.log("the three cards against devpost/visual-spec.md");
{
  // The spec's own example: the follow-up on 27 December, read on 28 November.
  const end = sessionsEndCard([2026, 12, 27], [2026, 11, 28]);
  for (const card of [SPIN_QUESTION, end, WEEK_CARD]) {
    inSpec(card.title, card.id + " title");
    inSpec(card.body, card.id + " body");
    for (const button of card.buttons) {
      // The end card's second button is the one label the spec does not carry
      // yet: tests/unit/words.test.mjs holds its wording and says why.
      if (button.answer !== ANSWER_SETUP_AGAIN) {
        inSpec(button.label, card.id + " button");
      }
    }
    is(card.framed, false, card.id + " is not framed: only a stop for danger is");
    is(card.lead, "", card.id + " has no lead");
    is(card.list.length, 0, card.id + " has no list");
  }
  is(SPIN_QUESTION.title, "A day without spinning", "the question's title");
  is(
    JSON.stringify(SPIN_QUESTION.buttons.map((b) => [b.label, b.answer])),
    JSON.stringify([
      ["Yes, it has", ANSWER_SPINNING],
      ["No, not once", ANSWER_CLEAR],
    ]),
    "the question's two answers, in the spec's order",
  );
  is(end.title, "You can stop the sessions", "the end card's title");
  is(
    JSON.stringify(end.buttons.map((b) => [b.label, b.answer])),
    JSON.stringify([
      ["Close", ANSWER_CLOSE],
      ["Set up again with my clinician", ANSWER_SETUP_AGAIN],
    ]),
    "the end card carries Close, and the way to the clinician's setup",
  );
  is(end.body.indexOf("by 27 December") > 0, true, "the end card names the follow-up date");
  is(
    JSON.stringify(WEEK_CARD.buttons.map((b) => [b.label, b.answer])),
    JSON.stringify([["OK", ANSWER_OK]]),
    "the week card carries one button, OK",
  );
  // With no first session on record the sentence carries no date, not a wrong one.
  is(
    sessionsEndCard(null, [2026, 11, 28]).body,
    "24 hours without positional spinning is where the home sessions end. Tell your clinician " +
      "at your follow-up visit. If the spinning comes back, contact them before you start again.",
    "the end card with no date to give",
  );
  // voice.md: neither card says the vertigo is cured or that the crystals moved.
  for (const card of [SPIN_QUESTION, end, WEEK_CARD]) {
    const words = (card.title + " " + card.body).toLowerCase();
    for (const never of ["cured", "crystal", "!", "well done", "congrat"]) {
      is(words.indexOf(never), -1, card.id + ' does not say "' + never + '"');
    }
  }
  ok("the question, the end and the week card are visual-spec.md's own, and none is framed");
}

// ---------------------------------------------------------------- 2. the days

console.log("the days of the programme, counted on the calendar");
{
  const m = emptyMemory();
  is(programmeDay(m, dayOfDate(2026, 11, 27)), 0, "before any session there is no day 1");

  // Across a month end: first session on 27 November.
  m.firstDay = dayOfDate(2026, 11, 27);
  is(programmeDay(m, dayOfDate(2026, 11, 27)), 1, "the day of the first session is day 1");
  is(programmeDay(m, dayOfDate(2026, 11, 28)), 2, "the next day is day 2");
  is(programmeDay(m, dayOfDate(2026, 11, 30)), 4, "30 November is day 4");
  is(programmeDay(m, dayOfDate(2026, 12, 1)), 5, "1 December is day 5, across the month end");
  is(programmeDay(m, dayOfDate(2026, 12, 4)), 8, "4 December is day 8");
  is(programmeDay(m, dayOfDate(2026, 11, 26)), 0, "a day before the first session is not counted");

  // Across a year end: first session on 29 December.
  m.firstDay = dayOfDate(2026, 12, 29);
  is(programmeDay(m, dayOfDate(2026, 12, 31)), 3, "31 December is day 3");
  is(programmeDay(m, dayOfDate(2027, 1, 1)), 4, "1 January is day 4, across the year end");
  is(programmeDay(m, dayOfDate(2027, 1, 5)), 8, "5 January is day 8");

  // Across the end of February in a leap year and in a common one.
  m.firstDay = dayOfDate(2028, 2, 27);
  is(programmeDay(m, dayOfDate(2028, 3, 1)), 4, "1 March 2028 is day 4: February had 29 days");
  m.firstDay = dayOfDate(2027, 2, 27);
  is(programmeDay(m, dayOfDate(2027, 3, 1)), 3, "1 March 2027 is day 3: February had 28");

  // The day is the person's own: a late evening and the next morning are two
  // days, and they are the two the calendar says.
  const evening = localDay(new Date(2026, 11, 31, 22, 30, 0));
  const morning = localDay(new Date(2027, 0, 1, 7, 0, 0));
  is(morning - evening, 1, "New Year's Eve and New Year's morning are one day apart");
  is(evening, dayOfDate(2026, 12, 31), "the evening's day is 31 December");
  is(morning, dayOfDate(2027, 1, 1), "the morning's day is 1 January");
  is(JSON.stringify(dateOfDay(morning)), JSON.stringify([2027, 1, 1]), "and reads back as a date");
  for (const [y, mo, d] of [
    [2026, 11, 27],
    [2026, 12, 31],
    [2027, 1, 1],
    [2028, 2, 29],
  ]) {
    is(
      JSON.stringify(dateOfDay(dayOfDate(y, mo, d))),
      JSON.stringify([y, mo, d]),
      "a date read back from its day: " + [y, mo, d].join("-"),
    );
  }
  ok("day 1 is the first session's day, across a month end, a year end and a leap day");
}

// ---------------------------------------------------------------- 3. the date

console.log("the follow-up visit, one month after the first session");
{
  const after = (y, mo, d) => {
    const date = dateOfDay(monthAfter(dayOfDate(y, mo, d)));
    return dayAndMonth(date[2], date[1]) + " " + date[0];
  };
  is(after(2026, 11, 27), "27 December 2026", "from 27 November");
  is(after(2026, 12, 15), "15 January 2027", "from 15 December, into the next year");
  is(after(2026, 12, 31), "31 January 2027", "from 31 December");
  is(after(2027, 1, 31), "28 February 2027", "from 31 January: February's last day");
  is(after(2028, 1, 31), "29 February 2028", "and in a leap year its 29th");
  is(after(2027, 1, 29), "28 February 2027", "from 29 January in a common year");
  is(after(2027, 3, 31), "30 April 2027", "from 31 March: April has 30");
  is(after(2027, 2, 28), "28 March 2027", "from 28 February: the same day of March");
  is(dayAndMonth(27, 12), "27 December", "a day and a month, as the spec writes it");
  is(dayAndMonth(1, 1), "1 January", "with no leading zero");
  is(dayAndMonth(5, 13), "", "a month that does not exist gives nothing");

  const m = emptyMemory();
  is(followUpDay(m), -1, "with no first session there is no follow-up date");
  m.firstDay = dayOfDate(2026, 11, 27);
  is(followUpDay(m), dayOfDate(2026, 12, 27), "the follow-up day is a month after the first");

  // The date as a card writes it. The year is written whenever the date is
  // not in the current year or is in the past.
  is(dateWords([2026, 12, 27], [2026, 11, 28]), "27 December", "this year's and still to come: a day and a month");
  is(dateWords([2026, 12, 27], [2026, 12, 27]), "27 December", "today itself has not passed");
  is(dateWords([2027, 1, 15], [2026, 12, 16]), "15 January 2027", "next year's: with its year");
  is(dateWords([2026, 10, 27], [2026, 12, 1]), "27 October 2026", "passed, this year: with its year");
  is(dateWords([2026, 12, 27], [2027, 1, 3]), "27 December 2026", "passed, last year: with its year");
  is(dateWords([2026, 13, 27], [2026, 12, 1]), "", "a month that does not exist gives nothing");
  is(datePassed([2026, 12, 27], [2026, 12, 27]), false, "the day itself is not past");
  is(datePassed([2026, 12, 27], [2026, 12, 28]), true, "the day after is");
  is(datePassed([2026, 12, 27], [2027, 1, 1]), true, "and so is the next year");
  is(datePassed([2027, 1, 1], [2026, 12, 31]), false, "a later year is not past, whatever its month");
  is(datePassed([2026, 11, 30], [2026, 12, 1]), true, "an earlier month is past, whatever its day");

  // And the end card's sentence about it.
  const LEAD = "24 hours without positional spinning is where the home sessions end. ";
  const TAIL = " If the spinning comes back, contact them before you start again.";
  const body = (followUp, today) => sessionsEndCard(followUp, today).body;
  is(
    body([2026, 12, 27], [2026, 11, 28]),
    LEAD + "Tell your clinician at your follow-up visit, by 27 December." + TAIL,
    "still to come: the spec's own sentence",
  );
  is(
    body([2026, 12, 27], [2026, 12, 27]),
    LEAD + "Tell your clinician at your follow-up visit, by 27 December." + TAIL,
    "on the day itself it is still to come",
  );
  is(
    body([2027, 1, 15], [2026, 12, 16]),
    LEAD + "Tell your clinician at your follow-up visit, by 15 January 2027." + TAIL,
    "still to come, next year: with the year",
  );
  is(
    body([2026, 10, 27], [2026, 12, 1]),
    LEAD + "Tell your clinician now; the follow-up visit was due by 27 October 2026." + TAIL,
    "passed: tell them now, and when it was due, with the year",
  );
  is(
    body([2026, 12, 27], [2026, 12, 28]),
    LEAD + "Tell your clinician now; the follow-up visit was due by 27 December 2026." + TAIL,
    "passed by one day",
  );

  // From the memory, as the Lens builds it: a first session on 27 September
  // 2026 and an end card read on 1 December.
  const late = emptyMemory();
  late.firstDay = dayOfDate(2026, 9, 27);
  is(
    body(dateOfDay(followUpDay(late)), dateOfDay(dayOfDate(2026, 12, 1))),
    LEAD + "Tell your clinician now; the follow-up visit was due by 27 October 2026." + TAIL,
    "a first session on 27 September, read on 1 December",
  );
  for (const card of [sessionsEndCard([2026, 10, 27], [2026, 12, 1]), sessionsEndCard([2027, 1, 15], [2026, 12, 16])]) {
    is(card.title, "You can stop the sessions", "the title does not change with the date");
    is(card.framed, false, "and the card is still not framed");
  }
  ok("27 November gives 27 December, 31 January gives the end of February, and a date that has passed says so with its year");
}

// ---------------------------------------------------------------- 4. ended

console.log("an ended programme survives a reload, and only the setup lifts it");
{
  const first = dayOfDate(2026, 11, 27);
  const disk = backed();
  const store = new Store(disk.io);
  store.setup("left", 2);
  is(store.current.firstDay, -1, "the setup alone is not the first session");
  store.add(first, session());
  store.add(first, session(4, 30));
  is(store.current.firstDay, first, "the first session done sets the first day");
  store.add(first + 1, session());
  is(store.current.firstDay, first, "and a later one does not move it");
  store.endProgramme(first + 2);
  is(store.current.ended, true, '"No, not once" ends the programme');

  // The Lens closed and opened again: a new Store over the same disk.
  const reopened = new Store(disk.io);
  is(reopened.current.ended, true, "the ended flag survives a reload");
  is(reopened.current.firstDay, first, "and so does the first session's day");
  is(reopened.current.ear, "left", "and the ear");
  is(recordDays(reopened.current).length, 2, "and both days of the record");
  is(opensOn(reopened.current, first + 2), OPENS_END, "a start the same day shows the end card");
  is(opensOn(reopened.current, first + 3), OPENS_END, "and the next day");
  is(opensOn(reopened.current, first + 40), OPENS_END, "and forty days on");
  is(followUpDay(reopened.current), dayOfDate(2026, 12, 27), "the end card's date is still 27 December");

  // The clinician setup done again lifts it, keeps the record, and starts the count again.
  reopened.setup("left", 3);
  is(reopened.current.ended, false, "the setup done again lifts the end");
  is(reopened.current.firstDay, -1, "and the count of days starts again");
  is(recordDays(reopened.current).length, 2, "the record stays");
  is(lastSession(reopened.current) !== null, true, "with its last session");
  is(opensOn(reopened.current, first + 40), OPENS_SAFETY, "a start now opens on the safety screens");
  reopened.add(first + 40, session());
  is(programmeDay(reopened.current, first + 40), 1, "the next session done is day 1 again");
  is(opensOn(reopened.current, first + 40), OPENS_SAFETY, "with no question on that day");
  is(opensOn(reopened.current, first + 41), OPENS_SPIN, "and the question the day after");
  const again = new Store(disk.io);
  is(again.current.ended, false, "the lifted end is lifted on disk too");
  is(again.current.firstDay, first + 40, "and the new first day is kept");

  // A memory this build cannot read the record of still keeps an end.
  const future = decode(JSON.stringify({ version: 99, setupDone: true, ended: true, firstDay: first }));
  is(future.ended, true, "an unknown version still gives up an ended programme");
  is(future.firstDay, first, "and the day the end card's date is counted from");
  is(decode(JSON.stringify({ version: 1, ended: "yes" })).ended, false, "ended is true or it is not");
  ok("ended holds across a reload and across days; the setup lifts it and keeps the record");
}

// ---------------------------------------------------------------- 5. old store

console.log("a store written before today still loads");
{
  // Exactly what the Lens wrote yesterday: no first day, no ended flag, no
  // record of either once-a-day card.
  const old = {
    version: 1,
    ear: "left",
    sessionsADay: 4,
    setupDone: true,
    flatAskedOnDay: 20786,
    stopCard: "",
    stopDay: -1,
    stopUntilSetup: false,
    days: [
      { day: 20784, sessions: [session(4, 12)] },
      { day: 20785, sessions: [] },
      { day: 20786, sessions: [session(), session(3, 21.4)] },
    ],
  };
  const disk = backed();
  disk.map.set(MEMORY_KEY, JSON.stringify(old));
  const store = new Store(disk.io);
  const m = store.current;
  is(m.setupDone, true, "its setup is kept");
  is(m.ear, "left", "its ear");
  is(m.sessionsADay, 4, "its sessions a day");
  is(m.flatAskedOnDay, 20786, "the day the lying-flat question was answered");
  is(m.days.length, 3, "all three of its days");
  is(recordDays(m).length, 2, "two of them with sessions to draw");
  is(lastSession(m).driftPosition, 3, "its last session, as it was");
  is(m.firstDay, 20784, "the first session's day is its oldest record's");
  // The oldest by its day, not by where it sits in the list, and never a day
  // that holds no session.
  const shuffled = decode(
    JSON.stringify({ ...old, days: [old.days[2], { day: 20780, sessions: [] }, old.days[0]] }),
  );
  is(shuffled.firstDay, 20784, "the oldest record is found whatever order the days are in");
  is(m.ended, false, "it has not ended");
  is(m.spinAskedOnDay, -1, "the question has never been answered");
  is(m.weekShownOnDay, -1, "and the week card never shown");
  is(programmeDay(m, 20786), 3, "so the day it was last used was day 3");
  is(opensOn(m, 20786), OPENS_SPIN, "and the next start asks the question");
  is(JSON.stringify(dateOfDay(followUpDay(m))), JSON.stringify([2026, 12, 27]), "its follow-up is 27 December");

  // An old store with a setup and no session yet has no first day.
  const fresh = decode(JSON.stringify({ version: 1, ear: "right", sessionsADay: 3, setupDone: true, days: [] }));
  is(fresh.firstDay, -1, "an old store with no record has no first day");
  is(fresh.setupDone, true, "and still has its setup");
  is(opensOn(fresh, 20786), OPENS_SAFETY, "and opens on the safety screens");

  // A first day of the wrong type is read as missing, not as zero.
  const damaged = decode(JSON.stringify({ ...old, firstDay: "soon" }));
  is(damaged.firstDay, 20784, "a first day of the wrong type falls back to the oldest record");
  // A first day of -1 with records is the state after a setup done again: it stays.
  const lifted = decode(JSON.stringify({ ...old, firstDay: -1 }));
  is(lifted.firstDay, -1, "a first day of -1 is kept: the count was started again on purpose");
  // And today's memory round-trips with all four new fields.
  const now = emptyMemory();
  now.firstDay = 20784;
  now.ended = true;
  now.spinAskedOnDay = 20786;
  now.weekShownOnDay = 20791;
  is(JSON.stringify(decode(encode(now))), JSON.stringify(now), "today's memory survives being written and read");
  ok("setup and records kept, and the first day taken from the oldest record");
}

// ---------------------------------------------------------------- 6. the order

console.log("the order of the once-a-day cards");
{
  const first = dayOfDate(2026, 11, 27);

  /** Every card a start shows before the safety screens, answering "Yes, it has". */
  const walk = (store, day) => {
    const shown = [];
    for (let guard = 0; guard < 6; guard += 1) {
      const next = opensOn(store.current, day);
      shown.push(next);
      if (next === OPENS_SPIN) {
        store.markSpinAsked(day);
      } else if (next === OPENS_WEEK) {
        store.markWeekShown(day);
      } else {
        break;
      }
    }
    return shown.join(" > ");
  };

  const store = new Store(null);
  store.setup("right", 3);
  is(walk(store, first), "safety", "day 1, before the first session: straight to the safety screens");
  store.add(first, session());
  is(walk(store, first), "safety", "day 1, second session: the question is not asked");
  is(spinQuestionDue(store.current, first), false, "it is never due on the first day");

  is(walk(store, first + 1), "spin > safety", "day 2: the question, then the safety screens");
  is(walk(store, first + 1), "safety", "day 2, second start: it is not asked again");
  store.add(first + 1, session());
  is(walk(store, first + 1), "safety", "day 2, after a session: still not asked again");

  for (let n = 3; n <= 7; n += 1) {
    is(walk(store, first + n - 1), "spin > safety", "day " + n + ": the question, and no week card yet");
  }
  is(weekCardDue(store.current, first + 6), false, "the week card is not due on day 7");
  is(weekCardDue(store.current, first + 7), true, "it is due on day 8");

  is(walk(store, first + 7), "spin > week > safety", "day 8: the question, the week card, then safety");
  is(walk(store, first + 7), "safety", "day 8, second start: neither is shown again");
  is(walk(store, first + 8), "spin > week > safety", "day 9: both again, once");

  // The week card only ever follows "Yes, it has": until the question is
  // answered that day, the question is what a start opens on.
  is(opensOn(store.current, first + 9), OPENS_SPIN, "day 10 opens on the question, not the week card");

  // A safety "Yes" wins over everything the new cards did before it.
  store.markSpinAsked(first + 9);
  store.markWeekShown(first + 9);
  store.stopForDay("stop-emergency", first + 9);
  is(opensOn(store.current, first + 9), OPENS_STOP, "a safety stop is what a start opens on that day");
  is(stopHolding(store.current, first + 9), "stop-emergency", "and it is the card that was put up");
  is(opensOn(store.current, first + 10), OPENS_SPIN, "the next day the stop has lapsed and the question is back");
  store.stopUntilSetupDone("stop-flat", first + 10);
  is(opensOn(store.current, first + 10), OPENS_STOP, "a lying-flat stop stands the same day");
  is(opensOn(store.current, first + 30), OPENS_STOP, "and twenty days on, before any question");
  is(opensAfterStops(store.current, first + 30), OPENS_SPIN, "behind it the question is still due");

  // An ended programme: the end card, on every day, and never a question.
  const ended = new Store(null);
  ended.setup("right", 3);
  ended.add(first, session());
  is(walk(ended, first + 1).split(" > ")[0], "spin", "day 2 opens on the question");
  ended.endProgramme(first + 1);
  for (const later of [1, 2, 7, 8, 30, 365]) {
    is(opensOn(ended.current, first + later), OPENS_END, "ended, " + later + " days after the first session");
  }
  is(spinQuestionDue(ended.current, first + 1), false, "the question is not due again the day it ended");
  // Even an ended programme gives way to a stop still standing.
  ended.stopUntilSetupDone("stop-flat", first + 1);
  is(opensOn(ended.current, first + 2), OPENS_STOP, "a standing stop comes before the end card");
  ended.setup("right", 3);
  is(opensOn(ended.current, first + 2), OPENS_SAFETY, "and the setup done again clears both");
  ok("nothing on day 1; the question from day 2; the week card after it from day 8; a stop before all");
}

console.log("");
console.log(checks + " comparisons, " + failures + " failures");
if (failures > 0) {
  process.exit(1);
}
console.log("the programme has an end");
