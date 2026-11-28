// Every word the Lens shows, copied from devpost/visual-spec.md sections 8 and 9.
// The safety lists are the wording of devpost/clinical-spec.md Part 2, one line
// per sign, grouped into the two screens that file describes.
//
// Kept in one file so a reading of the spec against the Lens is a reading of
// this file, and so tests/unit/words.test.mjs can check every line against the
// spec's own tables. Nothing here is phrased twice.
//
// This file uses only TypeScript that erases to JavaScript and touches no Lens
// Studio global, so Node can run it directly and the Lens can import it.

/** One button on a card: its label, and the answer it stands for. */
export interface ButtonText {
  label: string;
  /** What the flow does with it. */
  answer: string;
}

/** A card, drawn as light: a title, some lines, and buttons of equal weight. */
export interface CardText {
  id: string;
  title: string;
  /** The question above the list, where there is one. */
  lead: string;
  /** Large and heavier than the body: the one thing to do. */
  action: string;
  body: string;
  /** Each item is marked with a grain, not a dot. */
  list: string[];
  buttons: ButtonText[];
  /** Only the stop cards are framed, in Alizarin. */
  framed: boolean;
}

function card(c: Partial<CardText> & { id: string; title: string }): CardText {
  return {
    id: c.id,
    title: c.title,
    lead: c.lead === undefined ? "" : c.lead,
    action: c.action === undefined ? "" : c.action,
    body: c.body === undefined ? "" : c.body,
    list: c.list === undefined ? [] : c.list,
    buttons: c.buttons === undefined ? [] : c.buttons,
    framed: c.framed === true,
  };
}

// ---------------------------------------------------------------- the answers

export const ANSWER_NONE = "none";
export const ANSWER_YES = "yes";
export const ANSWER_CLOSE = "close";
export const ANSWER_START = "start";
export const ANSWER_DONE = "done";
export const ANSWER_SKIP = "skip";
export const ANSWER_BACK = "back";

/** The two equal-weight answers both safety screens carry. */
const SAFETY_BUTTONS: ButtonText[] = [
  { label: "None of these", answer: ANSWER_NONE },
  { label: "Yes, one of these", answer: ANSWER_YES },
];

const CLOSE_BUTTON: ButtonText[] = [{ label: "Close", answer: ANSWER_CLOSE }];

// ---------------------------------------------------------------- the cards

export const SAFETY_1: CardText = card({
  id: "safety-1",
  title: "Before every session",
  lead: "Is any of this new today?",
  list: [
    "A severe headache",
    "Double vision, or a change in your sight",
    "Slurred speech, or trouble swallowing",
    "Weakness or numbness in your face, an arm or a leg",
    "Unable to stand or walk without help",
    "A drooping eyelid",
  ],
  buttons: SAFETY_BUTTONS,
});

export const STOP_EMERGENCY: CardText = card({
  id: "stop-emergency",
  title: "Stop here",
  action: "Call 911 or your local emergency number now.",
  body: "These signs do not fit positional vertigo. Do not do the exercise today.",
  buttons: CLOSE_BUTTON,
  framed: true,
});

export const SAFETY_2: CardText = card({
  id: "safety-2",
  title: "One more check",
  lead: "Any of these since your last session?",
  list: [
    "Fainting, or nearly fainting",
    "New hearing loss, ringing or fullness in one ear",
    "Dizziness all the time, or spinning while your head is still",
    "Spinning that lasts longer than a few minutes",
    "Vomiting again and again",
    "A blow to the head or another injury",
  ],
  buttons: SAFETY_BUTTONS,
});

export const STOP_CLINICIAN: CardText = card({
  id: "stop-clinician",
  title: "Not today",
  body:
    "Contact your clinician today before you do this again. What you describe needs checking first.",
  buttons: CLOSE_BUTTON,
  framed: true,
});

export const FLAT_QUESTION: CardText = card({
  id: "flat-question",
  title: "One question about lying flat",
  body:
    "When you lie flat on your back, does turning your head left or right, without sitting up, set off strong spinning?",
  buttons: [
    { label: "No", answer: ANSWER_NONE },
    { label: "Yes", answer: ANSWER_YES },
  ],
});

export const STOP_FLAT: CardText = card({
  id: "stop-flat",
  title: "Not today",
  body:
    "Stop the sessions and contact your clinician. Spinning from turning the head while flat can mean a different canal, which needs a different manoeuvre.",
  buttons: CLOSE_BUTTON,
  framed: true,
});

/**
 * The three cards a "Yes" can put up, by id. A stop is remembered by its id, so
 * the card can be shown again at the next start without the flow having to
 * remember which question was answered (clinical-spec.md 2.1 and 2.3: a "yes"
 * stops the session, and the lying-flat one stops the program).
 */
const STOP_CARDS: CardText[] = [STOP_EMERGENCY, STOP_CLINICIAN, STOP_FLAT];

export const STOP_CARD_IDS: string[] = ["stop-emergency", "stop-clinician", "stop-flat"];

/** The stop card with this id, or null where the id is not one of the three. */
export function stopCardById(id: string): CardText | null {
  for (let i = 0; i < STOP_CARDS.length; i += 1) {
    if (STOP_CARDS[i].id === id) {
      return STOP_CARDS[i];
    }
  }
  return null;
}

export const SETUP: CardText = card({
  id: "setup",
  title: "Set with your clinician",
  body: "These come from the person who diagnosed you. Otohome does not choose them.",
  buttons: [{ label: "Start", answer: ANSWER_START }],
});

/** The two rows of the setup card, and the values each offers. */
export const SETUP_ROWS = [
  { label: "Ear being treated", values: ["Left", "Right"], defaultValue: "Right" },
  { label: "Sessions a day", values: ["2", "3", "4"], defaultValue: "3" },
];

/** Stop pressed during a session. */
export const STOPPED: CardText = card({
  id: "stopped",
  title: "Stopped",
  body: "Nothing was recorded for this session.",
  buttons: [{ label: "Back to the start", answer: ANSWER_BACK }],
});

/** The label on the Stop control beside the ring. */
export const STOP_LABEL = "Stop";

/** The one line shown while the bed frame is being set. */
export const CALIBRATE_LINE = "Look straight along the bed.";

// ---------------------------------------------------------------- the lines

export const LINE_HOLD_STILL = "Hold still.";
export const LINE_MOVED = "You moved. The count has waited.";
export const LINE_DONE = "Done.";
export const LINE_GUIDE = "Last time you drifted here.";

const INSTRUCTION_RIGHT = [
  "Turn your head right.",
  "Lie back. Find the ring.",
  "Turn your head left.",
  "Roll onto your left side.",
  "Sit up slowly.",
];

const INSTRUCTION_LEFT = [
  "Turn your head left.",
  "Lie back. Find the ring.",
  "Turn your head right.",
  "Roll onto your right side.",
  "Sit up slowly.",
];

export function instructionsFor(side: string): string[] {
  return side === "left" ? INSTRUCTION_LEFT : INSTRUCTION_RIGHT;
}

/** "12 seconds left." Never "1 seconds". */
export function secondsLeftLine(secondsLeft: number): string {
  const n = Math.max(1, Math.ceil(secondsLeft));
  return n === 1 ? "1 second left." : n + " seconds left.";
}

// ---------------------------------------------------------------- the record

/** The record card's rows, each a light label over a heavier value. */
export interface RecordRow {
  label: string;
  value: string;
  /**
   * The opening of the value that is drawn in Alizarin: the position's name,
   * and nothing else of the row (visual-spec.md 9, "the position name in
   * Alizarin"). Empty where the whole value is Stone.
   */
  name: string;
}

export function heldTitle(held: number, of: number): string {
  return held + " of " + of;
}

export const HELD_SUBTITLE = "positions held this session";

export const RECORD_KEY = "held, drifted, missed";

/** The key's three words, one per mark drawn beside it, in the spec's order. */
export const RECORD_KEY_WORDS = ["held", "drifted", "missed"];

/**
 * The session row. Past the last session of the day the count stops at the
 * day's own number and says the day is done, rather than reading "4 of 3".
 */
export function sessionRow(sessionIndex: number, sessionsADay: number): RecordRow {
  const done = sessionIndex >= sessionsADay;
  const n = done ? sessionsADay : sessionIndex;
  return {
    label: "The outer ring is this session",
    value:
      "Session " + n + " of " + sessionsADay + " today" + (done ? ", the day is done" : ""),
    name: "",
  };
}

/** "once", "twice", or how many times it was. */
function times(n: number): string {
  if (n <= 1) {
    return "once";
  }
  return n === 2 ? "twice" : n + " times";
}

/**
 * The drift row. `position` is 0 where the head never left a target mid-hold;
 * `count` is how many times it left that position's target, so a session that
 * drifted more than once does not read as though it drifted only once. The
 * degrees are the largest of those drifts.
 */
export function driftRow(position: number, count: number, driftDeg: number): RecordRow {
  if (position <= 0) {
    return { label: "No drift", value: "All four held steady", name: "" };
  }
  const name = "Position " + position;
  return {
    label: "Drifted " + times(count) + ", then held",
    value: name + ", " + Math.round(driftDeg) + " degrees",
    name: name,
  };
}

export function nextSessionRow(time: string): RecordRow {
  return { label: "Next session", value: time, name: "" };
}

export function recordButtons(nextTime: string): ButtonText[] {
  return [
    { label: "Done for now", answer: ANSWER_DONE },
    { label: "Skip ahead to " + nextTime, answer: ANSWER_SKIP },
  ];
}

/**
 * The record card. Its title is the count, which the card draws large on its
 * own, so the card itself carries no title line. "Skip ahead" stands in for the
 * clock and exists only inside Lens Studio, where there is no waiting until
 * two o'clock; its label says what it does. `inEditor` is read from the running
 * Lens, not from a setting, so a build for the glasses never carries it.
 */
export function recordCard(nextTime: string, inEditor: boolean): CardText {
  return card({
    id: "record",
    title: "",
    buttons: inEditor
      ? recordButtons(nextTime)
      : [{ label: "Done for now", answer: ANSWER_DONE }],
  });
}
