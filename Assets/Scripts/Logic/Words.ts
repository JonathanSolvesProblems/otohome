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
/** "Yes, it has": the spinning is still there. */
export const ANSWER_SPINNING = "spinning";
/** "No, not once": a day has passed without it. */
export const ANSWER_CLEAR = "clear";
export const ANSWER_OK = "ok";
/** "Set up again with my clinician": the one way to the setup card from a stop. */
export const ANSWER_SETUP_AGAIN = "setup-again";

/** The two equal-weight answers both safety screens carry. */
const SAFETY_BUTTONS: ButtonText[] = [
  { label: "None of these", answer: ANSWER_NONE },
  { label: "Yes, one of these", answer: ANSWER_YES },
];

const CLOSE_BUTTON: ButtonText[] = [{ label: "Close", answer: ANSWER_CLOSE }];

/**
 * The two buttons of a card whose stop is lifted by the clinician's setup done
 * again: the lying-flat stop and the end of the programme. Close closes the
 * card and nothing more, and the next start shows the card again. The second
 * button, of the same weight, is the way to the setup card, which then opens
 * with nothing chosen, so the setup is done again on purpose and is never
 * where a person lands by closing a card. A stop for the day (the emergency
 * and the clinician cards) carries Close alone: nothing lifts it but the day
 * ending.
 */
export const SETUP_AGAIN_LABEL = "Set up again with my clinician";
const CLOSE_OR_SETUP_AGAIN: ButtonText[] = [
  { label: "Close", answer: ANSWER_CLOSE },
  { label: SETUP_AGAIN_LABEL, answer: ANSWER_SETUP_AGAIN },
];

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
  buttons: CLOSE_OR_SETUP_AGAIN,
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

// ---------------------------------------------------------------- the end

/**
 * Asked once a day from the second day, before the day's first session and
 * before the safety screens (visual-spec.md 9, "The programme's end"). The one
 * place the Lens takes the person's word about the vertigo itself.
 */
export const SPIN_QUESTION: CardText = card({
  id: "spin-question",
  title: "A day without spinning",
  body: "In the last 24 hours, has lying down, rolling over or looking up set off spinning?",
  buttons: [
    { label: "Yes, it has", answer: ANSWER_SPINNING },
    { label: "No, not once", answer: ANSWER_CLEAR },
  ],
});

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** A date as a day and a month: "27 December". Month is 1 to 12. */
export function dayAndMonth(dayOfMonth: number, month: number): string {
  const name = month >= 1 && month <= 12 ? MONTHS[month - 1] : "";
  return name === "" ? "" : dayOfMonth + " " + name;
}

/**
 * True where a date is before today. Both are [year, month 1 to 12, day of the
 * month], as Memory.ts's dateOfDay gives them. The day itself has not passed.
 */
export function datePassed(date: readonly number[], today: readonly number[]): boolean {
  for (let i = 0; i < 3; i += 1) {
    if (date[i] !== today[i]) {
      return date[i] < today[i];
    }
  }
  return false;
}

/**
 * A date as a card writes it: a day and a month, "27 December", and its year
 * as well whenever it is not this year's or has already passed, "27 October
 * 2026". A date a year away, or one that has gone by, read without its year
 * is read as the wrong day.
 */
export function dateWords(date: readonly number[], today: readonly number[]): string {
  const words = dayAndMonth(date[2], date[1]);
  if (words === "") {
    return "";
  }
  return date[0] !== today[0] || datePassed(date, today) ? words + " " + date[0] : words;
}

/**
 * The sessions end. An ordinary card with no frame: it is not a stop for
 * danger. It reports the person's own answer and the protocol's rule, and says
 * nothing about a cure.
 *
 * `followUp` is the date of the follow-up visit, one month after the first
 * session, and `today` the day the card is shown on. While the date is still
 * to come the card gives it as the visit to tell the clinician at. This card
 * is shown at every start for as long as the programme stays ended, which can
 * be long after that date, so once it has passed the card says to tell them
 * now, and when the visit was due. Where no first session is on record
 * (`followUp` null) the sentence carries no date rather than a wrong one.
 */
export function sessionsEndCard(followUp: readonly number[] | null, today: readonly number[]): CardText {
  const when = followUp === null ? "" : dateWords(followUp, today);
  let tell = "Tell your clinician at your follow-up visit.";
  if (followUp !== null && when !== "") {
    tell = datePassed(followUp, today)
      ? "Tell your clinician now; the follow-up visit was due by " + when + "."
      : "Tell your clinician at your follow-up visit, by " + when + ".";
  }
  return card({
    id: "sessions-end",
    title: "You can stop the sessions",
    body:
      "24 hours without positional spinning is where the home sessions end. " +
      tell +
      " If the spinning comes back, contact them before you start again.",
    buttons: CLOSE_OR_SETUP_AGAIN,
  });
}

/**
 * After a week. A prompt, not a stop: its one button goes on to the safety
 * screens.
 */
export const WEEK_CARD: CardText = card({
  id: "week-of-sessions",
  title: "A week of sessions",
  body:
    "In one trial 95% of people were clear of spinning within a week. Contact your clinician " +
    "now: another canal or another cause may need checking.",
  buttons: [{ label: "OK", answer: ANSWER_OK }],
});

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

// ---------------------------------------------------------------- the spoken lines

// Everything shown is also spoken, because the eyes may be shut while the room
// spins (.design/brand/CHARTER.md, law 17; visual-spec.md 7 and the Spoken
// column of 8). The lines are clips, one a line, made from these words with
// ElevenLabs text to speech and kept in Assets/Voice. Each line has a short id
// that does not change, and its clip is the audio asset of that name.
// devpost/voice-lines.md is this list as it was written out for recording, and
// tests/unit/voice.test.mjs holds the three together: the spec, this file and
// that one.

/** One line the Lens says. */
export interface SpokenLine {
  /** Short and stable: the name of the line's clip, and what the log prints. */
  id: string;
  /** The words, as visual-spec.md 8 gives them. */
  text: string;
  /** When it is said, for the person recording it. */
  when: string;
}

export const SAY_CALIBRATE = "calibrate";
export const SAY_STEP_5 = "step-5";
export const SAY_HOLD_STILL = "hold-still";
export const SAY_TEN_SECONDS = "ten-seconds";
export const SAY_MOVED = "moved";
export const SAY_GUIDE = "guide";

/** Steps 1 to 4 as spoken, right ear. The left ear's are these with left and right swapped. */
const SPOKEN_RIGHT = [
  "Sit tall on the bed. Turn your head to the right until you find the ring.",
  "Lie back quickly, shoulders on the pillow, head still turned. Find the ring, up and to your right.",
  "Keep your head down. Turn it to the left until you find the ring.",
  "Roll onto your left side and look down toward the floor. Find the ring.",
];

const SPOKEN_LEFT = [
  "Sit tall on the bed. Turn your head to the left until you find the ring.",
  "Lie back quickly, shoulders on the pillow, head still turned. Find the ring, up and to your left.",
  "Keep your head down. Turn it to the right until you find the ring.",
  "Roll onto your right side and look down toward the floor. Find the ring.",
];

/** Step 5 says the same thing for either ear. */
const SPOKEN_STEP_5 = "Sit up slowly. Stay sitting until the room is steady.";

/**
 * The extra guide of hold rule 8, as it can be recorded. visual-spec.md 8 has
 * it name the degrees ("Last time you drifted 30 degrees here."), which a
 * recording cannot do for every angle, so the recorded line leaves them out.
 */
const SPOKEN_GUIDE = "Last time you drifted here. Take it slowly.";

/** The id of a step's own line: "step-2-left", and "step-5" for either ear. */
export function instructionSayId(step: number, side: string): string {
  if (step === 5) {
    return SAY_STEP_5;
  }
  return "step-" + step + "-" + (side === "left" ? "left" : "right");
}

function stepLines(side: string, words: string[]): SpokenLine[] {
  const out: SpokenLine[] = [];
  for (let i = 0; i < words.length; i += 1) {
    out.push({
      id: instructionSayId(i + 1, side),
      text: words[i],
      when: "Step " + (i + 1) + ", " + side + " ear: once, when the step begins.",
    });
  }
  return out;
}

/**
 * Every line the Lens says, in the order a person would read them aloud to
 * record them: the calibration line, the right ear's four positions, the
 * sit-up, the left ear's four positions, then the short lines.
 */
export const SPOKEN_LINES: SpokenLine[] = [
  {
    id: SAY_CALIBRATE,
    text: CALIBRATE_LINE,
    when: "Before the first position, when the line appears. From straight ahead.",
  },
]
  .concat(stepLines("right", SPOKEN_RIGHT))
  .concat([
    {
      id: SAY_STEP_5,
      text: SPOKEN_STEP_5,
      when: "Step 5, either ear: once, when the step begins.",
    },
  ])
  .concat(stepLines("left", SPOKEN_LEFT))
  .concat([
    {
      id: SAY_HOLD_STILL,
      text: LINE_HOLD_STILL,
      when:
        "When the face reaches the ring and the head is still moving. Held back while the step's own line is being said, 2 seconds at most. Not again within 4 seconds.",
    },
    {
      id: SAY_TEN_SECONDS,
      text: "Ten seconds left.",
      when: "Once in each 30 second hold, when 10 seconds are left. Never in the 5 second one.",
    },
    {
      id: SAY_MOVED,
      text: "You moved. The count has waited for you.",
      when: "When the face leaves the ring after the count has begun. Not again within 6 seconds.",
    },
    {
      id: SAY_GUIDE,
      text: SPOKEN_GUIDE,
      when: "In a later session, when the step that drifted most last time begins. In place of that step's own line.",
    },
  ]);

/** The line with this id, or null where no line has it. */
export function spokenLine(id: string): SpokenLine | null {
  for (let i = 0; i < SPOKEN_LINES.length; i += 1) {
    if (SPOKEN_LINES[i].id === id) {
      return SPOKEN_LINES[i];
    }
  }
  return null;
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
