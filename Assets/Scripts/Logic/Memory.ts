// What Otohome remembers between sessions: the ear and the sessions a day the
// clinician set, and one record per session held, so the record card can draw
// the days and the next session can carry the extra guide of hold rule 8. It
// also keeps the day the first session was done and whether the programme has
// ended, because the home sessions are a programme with an end
// (clinical-spec.md 2.5).
//
// It is kept as one JSON string under one key, so a reading or a clearing is one
// call, and so the whole of it can be handed to Node for the tests. The Lens
// passes global.persistentStorageSystem.store; Node passes a plain map. Nothing
// here touches a Lens Studio global, so Node can run it directly.
//
// A write can fail, and a failed write must never take the moment with it: the
// call that writes a safety stop down is the call that shows its card. So every
// write is guarded, a failure is logged as "[otohome] store write failed", and
// what was to be written stays in the memory for the rest of the run.
//
// The store cannot grow without end. It keeps the session records of the last
// RECORD_DAYS_KEPT days, with angles to 0.1 of a degree, and the day of the
// first session is kept beside them, so the programme's days are still counted
// from a record that has been let go.
//
// Only a device shows this working. In the preview the store is empty every time
// the Lens restarts, which is why "Skip ahead" carries session 2 inside one run
// (design-brief.md, "Risks and open questions").

/**
 * The ids of the three stop cards, which is all this file needs to know about
 * them. They are Words.ts's own ids, repeated here rather than imported so
 * that this file still erases to a module with no imports and Node can run it
 * on its own; tests/unit/words.test.mjs reads both and holds them together.
 */
const STOP_CARD_IDS = ["stop-emergency", "stop-clinician", "stop-flat"];

/** The slice of GeneralDataStore this file uses, so Node can stand in for it. */
export interface KeyValueStore {
  has(key: string): boolean;
  getString(key: string): string;
  putString(key: string, value: string): void;
}

/** Four positions, whether each was held, and the session's largest drift. */
export interface SessionRecord {
  /** Positions 1 to 4: true where the hold completed. */
  held: boolean[];
  /**
   * The position the record card names and draws broken, 1 to 4, or 0 where
   * the head never left a target mid-hold. Step 5 is the sit-up, not a
   * position, so it is never named here.
   */
  driftPosition: number;
  /** How many times the head left that position's target mid-hold. */
  driftCount: number;
  driftDeg: number;
  /**
   * Hold rule 8's guide for the next session: the step that drifted most, 1 to
   * 5, or 0. It comes from HoldRule's own nextSessionGuide, so it is the same
   * step the session log named, and unlike driftPosition it can be step 5.
   */
  guideStep: number;
  guideDeg: number;
}

export interface DayRecord {
  /** The day the sessions were done, as the Lens counts days. */
  day: number;
  sessions: SessionRecord[];
}

export interface Memory {
  version: number;
  ear: string;
  sessionsADay: number;
  setupDone: boolean;
  /** The day the lying-flat question was last answered, or -1 for never. */
  flatAskedOnDay: number;
  /**
   * The stop card a "Yes" put up, by its id in Words.ts, or "" for none. A
   * stop is remembered, so closing its card cannot be a way back into the
   * session it stopped (clinical-spec.md 2.1: "Do not do the exercise today").
   */
  stopCard: string;
  /** The local day that stop was answered on, or -1. It holds for that day. */
  stopDay: number;
  /**
   * A lying-flat "Yes". clinical-spec.md 2.3: "stop the Epley program and
   * contact the clinician", so this one does not end with the day. It holds
   * until the clinician setup is done again.
   */
  stopUntilSetup: boolean;
  /**
   * The local day the first session was done, or -1 before any. The days of
   * the programme are counted from it: this is day 1.
   */
  firstDay: number;
  /**
   * The person answered that 24 hours had passed without positional spinning,
   * which is where the home sessions end (clinical-spec.md 2.5, Radtke 2004).
   * It holds until the clinician setup is done again, as a lying-flat stop
   * does, and no session is offered while it stands.
   */
  ended: boolean;
  /** The day the day-without-spinning question was last answered, or -1. */
  spinAskedOnDay: number;
  /** The day the week-of-sessions card was last read and closed, or -1. */
  weekShownOnDay: number;
  days: DayRecord[];
}

export const MEMORY_KEY = "otohome.memory.v1";
export const MEMORY_VERSION = 1;

/**
 * How many days of session records are kept, counted back from the newest day
 * on record. The record card draws the last three and hold rule 8 reads the
 * last session, so fourteen is room to spare for both and for a clinician to
 * look back over two weeks.
 */
export const RECORD_DAYS_KEPT = 14;

/** What a failed write is logged as. The reason follows it. */
export const WRITE_FAILED = "[otohome] store write failed";

export function emptyMemory(): Memory {
  return {
    version: MEMORY_VERSION,
    ear: "right",
    sessionsADay: 3,
    setupDone: false,
    flatAskedOnDay: -1,
    stopCard: "",
    stopDay: -1,
    stopUntilSetup: false,
    firstDay: -1,
    ended: false,
    spinAskedOnDay: -1,
    weekShownOnDay: -1,
    days: [],
  };
}

export function encode(m: Memory): string {
  return JSON.stringify(m);
}

/**
 * Read a stored memory back. Nothing in here throws, whatever the stored text
 * holds: the store is read inside the Lens's onAwake, before anything is
 * drawn, so a damaged entry that threw would leave a person with no Lens at
 * all rather than with a lost record. A day or a session that cannot be read
 * is dropped and the rest is kept, and a memory written by a version this
 * build does not know still gives up the clinician's setup, any stop still
 * standing and an ended programme, because those are the parts that matter
 * before a session.
 *
 * A memory written before the programme had an end carries neither the first
 * session's day nor the ended flag. It loads as it always did, with its setup
 * and its records, and the first session's day is taken from the oldest record
 * it holds.
 */
export function decode(text: string): Memory {
  try {
    return read(text);
  } catch (e) {
    return emptyMemory();
  }
}

function read(text: string): Memory {
  const m = emptyMemory();
  if (!text) {
    return m;
  }
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch (e) {
    return m;
  }
  if (!raw || typeof raw !== "object") {
    return m;
  }
  if (raw.ear === "left" || raw.ear === "right") {
    m.ear = raw.ear;
  }
  const n = Number(raw.sessionsADay);
  if (n === 2 || n === 3 || n === 4) {
    m.sessionsADay = n;
  }
  m.setupDone = raw.setupDone === true;
  if (typeof raw.stopCard === "string" && STOP_CARD_IDS.indexOf(raw.stopCard) >= 0) {
    m.stopCard = raw.stopCard;
    m.stopDay = whole(raw.stopDay, -1);
    m.stopUntilSetup = raw.stopUntilSetup === true;
  }
  // An ended programme is kept whatever else can be read, as a stop is: a
  // memory that lost it would offer sessions the person was told to stop.
  m.ended = raw.ended === true;
  const firstKnown = typeof raw.firstDay === "number" && isFinite(raw.firstDay);
  if (firstKnown) {
    m.firstDay = Math.max(-1, Math.round(raw.firstDay as number));
  }
  if (raw.version !== MEMORY_VERSION) {
    // The record's own shape is what a version changes, so it is not read, and
    // the once-a-day questions are asked again today rather than assumed.
    return m;
  }
  m.flatAskedOnDay = whole(raw.flatAskedOnDay, -1);
  m.spinAskedOnDay = whole(raw.spinAskedOnDay, -1);
  m.weekShownOnDay = whole(raw.weekShownOnDay, -1);
  if (Array.isArray(raw.days)) {
    for (const d of raw.days as unknown[]) {
      const day = dayEntry(d);
      if (day !== null) {
        m.days.push(day);
      }
    }
  }
  if (!firstKnown) {
    // Written before the first session's day was kept, or with it damaged.
    // Read off the whole record, before any of it is let go.
    m.firstDay = oldestRecordDay(m);
  }
  // A store written before the record was trimmed holds every day there ever
  // was. It loads as its trimmed form would, so the two are one memory.
  trimRecord(m);
  return m;
}

/**
 * Let go of every day more than RECORD_DAYS_KEPT - 1 days older than the
 * newest day on record. The days kept stay in the order they were added.
 */
function trimRecord(m: Memory): void {
  let newest = -Infinity;
  for (let i = 0; i < m.days.length; i += 1) {
    if (m.days[i].day > newest) {
      newest = m.days[i].day;
    }
  }
  const kept: DayRecord[] = [];
  for (let i = 0; i < m.days.length; i += 1) {
    if (m.days[i].day > newest - RECORD_DAYS_KEPT) {
      kept.push(m.days[i]);
    }
  }
  m.days = kept;
}

/** An angle as the store keeps it: to 0.1 of a degree. */
function tenth(v: number): number {
  return Math.round(v * 10) / 10;
}

/** The day of the oldest session a memory holds, or -1 where it holds none. */
function oldestRecordDay(m: Memory): number {
  let oldest = -1;
  for (let i = 0; i < m.days.length; i += 1) {
    if (m.days[i].sessions.length === 0) {
      continue;
    }
    if (oldest < 0 || m.days[i].day < oldest) {
      oldest = m.days[i].day;
    }
  }
  return oldest;
}

/** One day of the record, or null where it cannot be read at all. */
function dayEntry(d: unknown): DayRecord | null {
  if (!d || typeof d !== "object") {
    return null;
  }
  const row = d as Record<string, unknown>;
  const day = Number(row.day);
  if (!isFinite(day)) {
    return null;
  }
  const sessions: SessionRecord[] = [];
  if (Array.isArray(row.sessions)) {
    for (const s of row.sessions as unknown[]) {
      if (!s || typeof s !== "object") {
        continue;
      }
      const one = s as Record<string, unknown>;
      sessions.push({
        held: fourFlags(one.held),
        driftPosition: clampPosition(one.driftPosition),
        driftCount: Math.max(0, whole(one.driftCount, 0)),
        driftDeg: tenth(number(one.driftDeg, 0)),
        guideStep: clampStep(one.guideStep),
        guideDeg: tenth(number(one.guideDeg, 0)),
      });
    }
  }
  return { day: Math.round(day), sessions: sessions };
}

function number(v: unknown, fallback: number): number {
  const n = Number(v);
  return isFinite(n) ? n : fallback;
}

function whole(v: unknown, fallback: number): number {
  const n = Number(v);
  return isFinite(n) ? Math.round(n) : fallback;
}

function fourFlags(v: unknown): boolean[] {
  const out = [false, false, false, false];
  if (Array.isArray(v)) {
    for (let i = 0; i < 4 && i < v.length; i += 1) {
      out[i] = v[i] === true;
    }
  }
  return out;
}

function clampPosition(v: unknown): number {
  const n = Math.round(Number(v));
  return n >= 1 && n <= 4 ? n : 0;
}

/** The guide may be any of the five steps, the sit-up included. */
function clampStep(v: unknown): number {
  const n = Math.round(Number(v));
  return n >= 1 && n <= 5 ? n : 0;
}

/**
 * True where the setup card's two rows are both chosen: an ear, and two, three
 * or four sessions a day. The card can be up with neither marked (after "Set up
 * again with my clinician"), and Start means nothing until both are.
 */
export function setupChosen(ear: string, sessionsADay: number): boolean {
  return (
    (ear === "left" || ear === "right") &&
    (sessionsADay === 2 || sessionsADay === 3 || sessionsADay === 4)
  );
}

// ---------------------------------------------------------------- the store

/**
 * The memory, and the one place it is written. With no backing store (the
 * preview before persistent storage answers, or a Node test that passes null)
 * it still works for the run it is in, and says so.
 */
export class Store {
  readonly persists: boolean;
  private backing: KeyValueStore | null;
  private memory: Memory;
  /** Where a failed write is reported. The Lens hands in its print. */
  private log: ((line: string) => void) | null;

  constructor(backing: KeyValueStore | null, log?: (line: string) => void) {
    this.backing = backing;
    this.log = log === undefined ? null : log;
    this.persists = backing !== null;
    // Reading the store itself can fail as readily as the text in it, and this
    // runs before the Lens has drawn anything, so neither may throw.
    let text = "";
    try {
      if (backing !== null && backing.has(MEMORY_KEY)) {
        text = backing.getString(MEMORY_KEY);
      }
    } catch (e) {
      text = "";
    }
    this.memory = decode(typeof text === "string" ? text : "");
  }

  get current(): Memory {
    return this.memory;
  }

  /**
   * Change the memory and write it through in one step. The change is made
   * first and stays made whatever the write does, so a stop the store refused
   * still stands for the rest of the run, and the next write that succeeds
   * carries it.
   */
  change(f: (m: Memory) => void): void {
    f(this.memory);
    this.write();
  }

  /**
   * The one place the store is written. It never throws: the callers are in
   * the middle of showing a person something, and a full or failing store is
   * not a reason to stop showing it.
   */
  private write(): void {
    if (this.backing === null) {
      return;
    }
    try {
      this.backing.putString(MEMORY_KEY, encode(this.memory));
    } catch (e) {
      if (this.log !== null) {
        this.log(WRITE_FAILED + ": " + e);
      }
    }
  }

  /**
   * The clinician's settings. Doing the setup again is what lifts a lying-flat
   * stop: clinical-spec.md 2.3 sends the person back to the clinician, and the
   * clinician coming back to this screen is the Lens's record of that.
   *
   * It is also what starts the programme, the first time and every time after:
   * an ended programme is lifted the same way, and the days are counted again
   * from the next session done. The record of the sessions already held stays.
   *
   * A setup with a row not chosen is not a setup: nothing is changed and false
   * comes back. The lying-flat question is asked again before the next
   * session, whatever was answered earlier that day, because the answer that
   * was on record belongs to the setup before this one. A stop for the day (an
   * emergency or clinician "Yes") is not lifted: it ends with its day and with
   * nothing else.
   */
  setup(ear: string, sessionsADay: number): boolean {
    if (!setupChosen(ear, sessionsADay)) {
      return false;
    }
    this.change((m) => {
      m.ear = ear;
      m.sessionsADay = sessionsADay;
      m.setupDone = true;
      if (m.stopUntilSetup) {
        m.stopCard = "";
        m.stopDay = -1;
        m.stopUntilSetup = false;
      }
      m.flatAskedOnDay = -1;
      m.firstDay = -1;
      m.ended = false;
      m.spinAskedOnDay = -1;
      m.weekShownOnDay = -1;
    });
    return true;
  }

  /**
   * Record a finished session on this day. The first one after a setup is
   * where the programme's days are counted from.
   */
  add(day: number, record: SessionRecord): void {
    this.change((m) => {
      let d = dayOf(m, day);
      if (d === null) {
        d = { day: day, sessions: [] };
        m.days.push(d);
      }
      // The store's own copy, with its angles to 0.1 of a degree.
      d.sessions.push({
        held: record.held,
        driftPosition: record.driftPosition,
        driftCount: record.driftCount,
        driftDeg: tenth(record.driftDeg),
        guideStep: record.guideStep,
        guideDeg: tenth(record.guideDeg),
      });
      if (m.firstDay < 0) {
        m.firstDay = day;
      }
      trimRecord(m);
    });
  }

  /** Forget everything. A scenario needs a known memory to start from. */
  reset(): void {
    this.memory = emptyMemory();
    this.write();
  }

  markFlatAsked(day: number): void {
    this.change((m) => {
      m.flatAskedOnDay = day;
    });
  }

  /**
   * A "Yes" on one of the two safety screens. The card is kept with the day it
   * was answered on, so every start for the rest of that day shows it again
   * rather than the safety screens.
   */
  stopForDay(cardId: string, day: number): void {
    this.change((m) => {
      m.stopCard = cardId;
      m.stopDay = day;
      m.stopUntilSetup = false;
    });
  }

  /** "Yes, it has": the spinning is still there, and the question is done for today. */
  markSpinAsked(day: number): void {
    this.change((m) => {
      m.spinAskedOnDay = day;
    });
  }

  /**
   * "No, not once": 24 hours without positional spinning, on the person's own
   * word. The programme has ended, and stays ended until the setup is done
   * again.
   */
  endProgramme(day: number): void {
    this.change((m) => {
      m.spinAskedOnDay = day;
      m.ended = true;
    });
  }

  /** The week-of-sessions card was read and closed today. */
  markWeekShown(day: number): void {
    this.change((m) => {
      m.weekShownOnDay = day;
    });
  }

  /**
   * A lying-flat "Yes": the program stops until the setup is done again. The
   * question was asked and answered that day, and that is written in the same
   * step, so the answer is one write and not two.
   */
  stopUntilSetupDone(cardId: string, day: number): void {
    this.change((m) => {
      m.flatAskedOnDay = day;
      m.stopCard = cardId;
      m.stopDay = day;
      m.stopUntilSetup = true;
    });
  }
}

function dayOf(m: Memory, day: number): DayRecord | null {
  for (let i = 0; i < m.days.length; i += 1) {
    if (m.days[i].day === day) {
      return m.days[i];
    }
  }
  return null;
}

// ---------------------------------------------------------------- derived

/** Sessions already finished on this day. */
export function sessionsToday(m: Memory, day: number): SessionRecord[] {
  const d = dayOf(m, day);
  return d === null ? [] : d.sessions;
}

/** The session about to be done, counted from 1. */
export function sessionIndex(m: Memory, day: number): number {
  return sessionsToday(m, day).length + 1;
}

/**
 * The lying-flat question is asked before the day's first session, so it is due
 * whenever no session has been done today and it has not been answered today.
 */
export function flatQuestionDue(m: Memory, day: number): boolean {
  return m.flatAskedOnDay !== day;
}

/**
 * The stop card a start must show instead of the safety screens, or "" where
 * there is none. An emergency or clinician "Yes" holds for the rest of that
 * local day; a lying-flat "Yes" holds until the setup is done again.
 */
export function stopHolding(m: Memory, day: number): string {
  if (m.stopCard === "") {
    return "";
  }
  if (m.stopUntilSetup) {
    return m.stopCard;
  }
  return m.stopDay === day ? m.stopCard : "";
}

// ---------------------------------------------------------------- the programme

/**
 * Which day of the programme this is: 1 on the day the first session was done,
 * 2 the day after, and 0 before any session has been done at all.
 */
export function programmeDay(m: Memory, day: number): number {
  if (m.firstDay < 0 || day < m.firstDay) {
    return 0;
  }
  return day - m.firstDay + 1;
}

/**
 * "A day without spinning" is asked once a day from the second day, and never
 * on the first: a person cannot have gone a day without spinning on the day
 * they began (clinical-spec.md 2.5).
 */
export function spinQuestionDue(m: Memory, day: number): boolean {
  return programmeDay(m, day) >= 2 && m.spinAskedOnDay !== day;
}

/**
 * "A week of sessions" is shown once a day from the eighth day, which is the
 * first day after a whole week of them (Radtke 2004's one-week point).
 */
export function weekCardDue(m: Memory, day: number): boolean {
  return programmeDay(m, day) >= 8 && m.weekShownOnDay !== day;
}

/** What a start can open on, in the order the flow asks. */
export const OPENS_STOP = "stop";
export const OPENS_END = "end";
export const OPENS_SPIN = "spin";
export const OPENS_WEEK = "week";
export const OPENS_SAFETY = "safety";

/**
 * What a start opens on once no safety stop is standing: the end card of an
 * ended programme, then the day-without-spinning question, then the week
 * card, then the safety screens. The week card comes after the question
 * because it is only for a person whose answer was that the spinning is still
 * there; the other answer ends the programme before it is reached.
 */
export function opensAfterStops(m: Memory, day: number): string {
  if (m.ended) {
    return OPENS_END;
  }
  if (spinQuestionDue(m, day)) {
    return OPENS_SPIN;
  }
  if (weekCardDue(m, day)) {
    return OPENS_WEEK;
  }
  return OPENS_SAFETY;
}

/**
 * What a start opens on. A safety stop that is still standing comes before
 * everything the programme's end added: a "Yes" on a safety screen is about
 * danger, and nothing asked before it may stand in its way.
 */
export function opensOn(m: Memory, day: number): string {
  return stopHolding(m, day) !== "" ? OPENS_STOP : opensAfterStops(m, day);
}

/**
 * The last session held, which is the one hold rule 8 reads for the extra guide.
 * Days are kept in the order they were added, so the last session of the last
 * day with any is the latest.
 */
export function lastSession(m: Memory): SessionRecord | null {
  for (let i = m.days.length - 1; i >= 0; i -= 1) {
    const s = m.days[i].sessions;
    if (s.length > 0) {
      return s[s.length - 1];
    }
  }
  return null;
}

/**
 * The days the record card draws, oldest first, each as a list of sessions, with
 * the session just finished already in it.
 */
export function recordDays(m: Memory): SessionRecord[][] {
  const out: SessionRecord[][] = [];
  for (let i = 0; i < m.days.length; i += 1) {
    if (m.days[i].sessions.length > 0) {
      out.push(m.days[i].sessions);
    }
  }
  return out;
}

// ---------------------------------------------------------------- the clock

/**
 * Today, as the Lens counts days: the local calendar day. The day matters for
 * the lying-flat question and for a stop that holds until tomorrow, and both
 * are about the person's own day. Counting UTC days instead rolls the day over
 * in the middle of the evening west of Greenwich, which would ask the question
 * again between two evening sessions and let a stop lapse the same night.
 */
export function localDay(at?: Date): number {
  const d = at === undefined ? new Date() : at;
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}

/** The calendar date of a day the Lens counted: year, month 1 to 12, day of the month. */
export function dateOfDay(day: number): number[] {
  // localDay counts whole days of local time since 1 January 1970, so the
  // calendar date of that many days read as UTC is the local date.
  const d = new Date(day * 86400000);
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
}

/** The day the Lens would count for a calendar date. Month is 1 to 12. */
export function dayOfDate(year: number, month: number, dayOfMonth: number): number {
  return Math.floor(Date.UTC(year, month - 1, dayOfMonth) / 86400000);
}

/**
 * One month after a day: the same day of the next month, or that month's last
 * day where it has no such day (31 January gives 28 or 29 February).
 */
export function monthAfter(day: number): number {
  const date = dateOfDay(day);
  const year = date[1] === 12 ? date[0] + 1 : date[0];
  const month = date[1] === 12 ? 1 : date[1] + 1;
  // Day 0 of the month after is the last day of this one.
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return dayOfDate(year, month, Math.min(date[2], last));
}

/**
 * The follow-up visit: one month after the day of the first session, which is
 * the reassessment the guideline asks for (clinical-spec.md 2.5, KAS 7a). -1
 * where no session has been done.
 */
export function followUpDay(m: Memory): number {
  return m.firstDay < 0 ? -1 : monthAfter(m.firstDay);
}

/**
 * When the day's sessions fall. Three a day is the home-trial schedule
 * (clinical-spec.md 1.3, Radtke 2004); two and four are spread over the same
 * waking hours. The times exist so the record card can name the next one; the
 * Lens never waits for a clock of its own.
 */
const SESSION_TIMES: Record<string, string[]> = {
  "2": ["9:00 a.m.", "5:00 p.m."],
  "3": ["9:00 a.m.", "2:00 p.m.", "7:00 p.m."],
  "4": ["9:00 a.m.", "12:00 p.m.", "3:00 p.m.", "6:00 p.m."],
};

export function sessionTimes(sessionsADay: number): string[] {
  const t = SESSION_TIMES[String(sessionsADay)];
  return t === undefined ? SESSION_TIMES["3"] : t;
}

/**
 * The time of the session after the one just finished. `justFinished` counts
 * from 1. Past the day's last session the next is tomorrow's first.
 */
export function nextSessionTime(sessionsADay: number, justFinished: number): string {
  const times = sessionTimes(sessionsADay);
  if (justFinished >= times.length) {
    return times[0] + " tomorrow";
  }
  return times[justFinished];
}

/** True where another session is still due today. */
export function moreToday(sessionsADay: number, justFinished: number): boolean {
  return justFinished < sessionTimes(sessionsADay).length;
}
