// What Otohome remembers between sessions: the ear and the sessions a day the
// clinician set, and one record per session held, so the record card can draw
// the days and the next session can carry the extra guide of hold rule 8.
//
// It is kept as one JSON string under one key, so a reading or a clearing is one
// call, and so the whole of it can be handed to Node for the tests. The Lens
// passes global.persistentStorageSystem.store; Node passes a plain map. Nothing
// here touches a Lens Studio global, so Node can run it directly.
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
  days: DayRecord[];
}

export const MEMORY_KEY = "otohome.memory.v1";
export const MEMORY_VERSION = 1;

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
 * build does not know still gives up the clinician's setup and any stop still
 * standing, because those are the parts that matter before a session.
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
  if (raw.version !== MEMORY_VERSION) {
    // The record's own shape is what a version changes, so it is not read, and
    // the lying-flat question is asked again today rather than assumed.
    return m;
  }
  m.flatAskedOnDay = whole(raw.flatAskedOnDay, -1);
  if (Array.isArray(raw.days)) {
    for (const d of raw.days as unknown[]) {
      const day = dayEntry(d);
      if (day !== null) {
        m.days.push(day);
      }
    }
  }
  return m;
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
        driftDeg: number(one.driftDeg, 0),
        guideStep: clampStep(one.guideStep),
        guideDeg: number(one.guideDeg, 0),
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

  constructor(backing: KeyValueStore | null) {
    this.backing = backing;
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

  /** Change the memory and write it through in one step. */
  change(f: (m: Memory) => void): void {
    f(this.memory);
    if (this.backing !== null) {
      this.backing.putString(MEMORY_KEY, encode(this.memory));
    }
  }

  /**
   * The clinician's settings. Doing the setup again is what lifts a lying-flat
   * stop: clinical-spec.md 2.3 sends the person back to the clinician, and the
   * clinician coming back to this screen is the Lens's record of that.
   */
  setup(ear: string, sessionsADay: number): void {
    this.change((m) => {
      m.ear = ear === "left" ? "left" : "right";
      m.sessionsADay = sessionsADay;
      m.setupDone = true;
      m.stopCard = "";
      m.stopDay = -1;
      m.stopUntilSetup = false;
    });
  }

  /** Record a finished session on this day. */
  add(day: number, record: SessionRecord): void {
    this.change((m) => {
      let d = dayOf(m, day);
      if (d === null) {
        d = { day: day, sessions: [] };
        m.days.push(d);
      }
      d.sessions.push(record);
    });
  }

  /** Forget everything. A scenario needs a known memory to start from. */
  reset(): void {
    this.memory = emptyMemory();
    if (this.backing !== null) {
      this.backing.putString(MEMORY_KEY, encode(this.memory));
    }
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

  /** A lying-flat "Yes": the program stops until the setup is done again. */
  stopUntilSetupDone(cardId: string, day: number): void {
    this.change((m) => {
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
