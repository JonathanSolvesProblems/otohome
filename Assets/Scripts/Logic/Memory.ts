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
  /** The position with the largest drift mid-hold, or 0 where there was none. */
  driftPosition: number;
  driftDeg: number;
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
    days: [],
  };
}

export function encode(m: Memory): string {
  return JSON.stringify(m);
}

/**
 * Read a stored memory back. Anything unreadable, or written by a version this
 * build does not know, is replaced by an empty memory rather than throwing: a
 * person whose stored record cannot be read should still be able to do today's
 * session.
 */
export function decode(text: string): Memory {
  const base = emptyMemory();
  if (!text) {
    return base;
  }
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch (e) {
    return base;
  }
  if (!raw || typeof raw !== "object" || raw.version !== MEMORY_VERSION) {
    return base;
  }
  const m = emptyMemory();
  if (raw.ear === "left" || raw.ear === "right") {
    m.ear = raw.ear;
  }
  const n = Number(raw.sessionsADay);
  if (n === 2 || n === 3 || n === 4) {
    m.sessionsADay = n;
  }
  m.setupDone = raw.setupDone === true;
  const asked = Number(raw.flatAskedOnDay);
  m.flatAskedOnDay = isFinite(asked) ? Math.round(asked) : -1;
  if (Array.isArray(raw.days)) {
    for (const d of raw.days as DayRecord[]) {
      const sessions: SessionRecord[] = [];
      if (Array.isArray(d.sessions)) {
        for (const s of d.sessions) {
          sessions.push({
            held: fourFlags(s.held),
            driftPosition: clampPosition(s.driftPosition),
            driftDeg: isFinite(Number(s.driftDeg)) ? Number(s.driftDeg) : 0,
          });
        }
      }
      m.days.push({ day: Math.round(Number(d.day)) || 0, sessions: sessions });
    }
  }
  return m;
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
    let text = "";
    if (backing !== null && backing.has(MEMORY_KEY)) {
      text = backing.getString(MEMORY_KEY);
    }
    this.memory = decode(text);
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

  setup(ear: string, sessionsADay: number): void {
    this.change((m) => {
      m.ear = ear === "left" ? "left" : "right";
      m.sessionsADay = sessionsADay;
      m.setupDone = true;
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
