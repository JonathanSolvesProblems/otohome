// Checks what the flow decides, by driving Assets/Scripts/Logic/FlowRule.ts the
// way the Lens does: a start, a press, a frame. Flow.ts draws what that file
// decides and decides nothing itself, so this is the flow that runs.
//
//   node tests/unit/flowrule.test.mjs
//
// The Lens here is a stand-in with a clock that can be moved, a store whose
// writes can be made to fail, and a list of what was shown, in order.
//
// Six checks, in order:
//   1. The day is read when an answer is acted on, not when its card went up:
//      a safety "Yes" pressed after midnight on a screen raised before it
//      stops the new day, the lying-flat question is not skipped on a new day,
//      and a stop recorded at any moment before the ring is shown instead of
//      the calibration.
//   2. Close on a stop card or on the end card goes back to rest, and the next
//      start shows the same card. The stop that the clinician's setup lifts is
//      lifted only by "Set up again with my clinician", a setup card with
//      nothing chosen, both rows chosen, and Start.
//   3. A safety "Yes" shows its stop card before anything is written, and
//      shows it whether or not the write succeeds. The stop then holds for the
//      rest of the run.
//   4. A "Yes" on a safety screen or on the lying-flat question that is
//      waiting to be acted on is not replaced by a later press.
//   5. A start opens on what Memory.ts's opensOn says, and the order is
//      written out nowhere else.
//   6. The end card's follow-up date is read against the day the card is
//      shown on: once the date has passed the card says so, with the year.
//
// Exits non-zero on any mismatch.

import "../tools/ts-imports.mjs";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LOGIC = "../../Assets/Scripts/Logic/";
const R = await import(LOGIC + "FlowRule.ts");
const M = await import(LOGIC + "Memory.ts");
const W = await import(LOGIC + "Words.ts");

const { FlowRule } = R;
const { Store, MEMORY_KEY, dayOfDate, flatQuestionDue, opensOn, recordDays, sessionsToday, stopHolding } = M;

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

/** How many failures a block added, so each block can say whether it held. */
function block(title, body) {
  console.log(title);
  const before = failures;
  const said = body();
  if (failures === before) {
    ok(said);
  }
}

const D = dayOfDate(2026, 12, 1);
const SETUP_AGAIN = "Set up again with my clinician";

const session = () => ({
  held: [true, true, true, true],
  driftPosition: 0,
  driftCount: 0,
  driftDeg: 0,
  guideStep: 0,
  guideDeg: 0,
});

// ---------------------------------------------------------------- the stand-in Lens

/**
 * A Lens with nothing drawn: the clock, the store and a record of what the
 * rule asked to be shown. The clinician setup is already done, right ear and
 * three a day, unless `fresh` is set.
 */
function lens(options = {}) {
  const map = new Map();
  const w = {
    now: options.day === undefined ? D : options.day,
    writesFail: false,
    up: null,
    setup: { ear: "", sessionsADay: 0 },
    calibrations: 0,
    events: [],
    logs: [],
    map: map,
    showings: 0,
  };
  w.io = {
    has: (k) => map.has(k),
    getString: (k) => map.get(k),
    putString: (k, v) => {
      if (w.writesFail) {
        w.events.push("write failed");
        throw new Error("the store is full");
      }
      w.events.push("write");
      map.set(k, v);
    },
  };
  w.store = new Store(w.io, (line) => w.logs.push(line));
  const show = (id, card, extra) => {
    w.showings += 1;
    w.up = { id: id, key: id + "#" + w.showings, card: card, ...extra };
    w.events.push("show " + id);
  };
  w.host = {
    today: () => w.now,
    skipToTomorrow: () => {
      w.now += 1;
    },
    isUp: (key) => w.up !== null && w.up.key === key,
    showCard: (card) => show(card.id, card, {}),
    showSetup: (ear, sessionsADay) => {
      w.setup = { ear: ear, sessionsADay: sessionsADay };
      show("setup", W.SETUP, {});
    },
    rest: () => {
      w.up = null;
      w.events.push("rest");
    },
    calibrate: () => {
      w.up = null;
      w.calibrations += 1;
      w.events.push("calibrate");
    },
    stopSession: () => w.events.push("stop session"),
    log: (line) => w.logs.push("[otohome-flow] " + line),
  };
  if (options.fresh !== true) {
    w.store.setup("right", 3);
  }
  w.rule = new FlowRule(w.store, w.host);
  w.events.length = 0;
  return w;
}

/** Frames enough for any waiting press to be acted on. */
function settle(w) {
  for (let i = 0; i < 8; i += 1) {
    w.rule.frame();
  }
}

/** A press as Cards.ts sends it, with no frame run after it. */
function send(w, answer) {
  w.rule.pressed({
    cardId: w.up.id,
    cardKey: w.up.key,
    answer: answer,
    setup: { ear: w.setup.ear, sessionsADay: w.setup.sessionsADay },
  });
}

/** The answer a button on the card that is up stands for, or null where it has no such button. */
function answerOf(w, label) {
  if (w.up === null) {
    return null;
  }
  if (w.up.id === "setup") {
    // The setup card's rows, as Cards.ts handles them: a row changes a choice
    // and asks for a redraw.
    if (label === "Left" || label === "Right") {
      w.setup.ear = label.toLowerCase();
      return R.ANSWER_SETUP_CHANGED;
    }
    if (label === "2" || label === "3" || label === "4") {
      w.setup.sessionsADay = Number(label);
      return R.ANSWER_SETUP_CHANGED;
    }
  }
  for (const button of w.up.card.buttons) {
    if (button.label === label) {
      return button.answer;
    }
  }
  return null;
}

/** Press a button by its label and let the press be acted on. False where there is no such button. */
function press(w, label) {
  const answer = answerOf(w, label);
  if (answer === null) {
    return false;
  }
  send(w, answer);
  settle(w);
  return true;
}

const upId = (w) => (w.up === null ? "" : w.up.id);
const labels = (w) => (w.up === null ? "" : w.up.card.buttons.map((b) => b.label).join(" | "));

/** From a start to the lying-flat question, answering both safety screens "None of these". */
function toFlatQuestion(w) {
  w.rule.begin();
  press(w, "None of these");
  press(w, "None of these");
  return upId(w) === "flat-question";
}

// ---------------------------------------------------------------- 1. the day

block("1. the day is read when an answer is acted on", () => {
  // A safety screen raised at 23:58, and "Yes" pressed at 00:01.
  for (const [screens, card] of [
    [0, "stop-emergency"],
    [1, "stop-clinician"],
  ]) {
    const w = lens();
    w.rule.begin();
    for (let i = 0; i < screens; i += 1) {
      press(w, "None of these");
    }
    w.now = D + 1;
    press(w, "Yes, one of these");
    is(upId(w), card, card + ": the card after a Yes pressed past midnight");
    is(w.store.current.stopDay, D + 1, card + ": the stop is stored for the day of the Yes");
    is(stopHolding(w.store.current, D + 1), card, card + ": so it stands on that day");
    press(w, "Close");
    w.rule.begin();
    is(upId(w), card, card + ": and a start on the day of the Yes shows it, not the safety screens");
    is(w.calibrations, 0, card + ": no ring that day");
  }

  // The lying-flat question was answered yesterday evening. A session whose
  // safety screens went up at 23:58 is answered at 00:01: it is a new day.
  {
    const w = lens();
    w.store.markFlatAsked(D);
    w.rule.begin();
    w.now = D + 1;
    press(w, "None of these");
    press(w, "None of these");
    is(upId(w), "flat-question", "the lying-flat question is asked on the new day, not skipped");
    is(w.calibrations, 0, "and no ring before it is answered");
    press(w, "No");
    is(w.store.current.flatAskedOnDay, D + 1, 'its "No" is written for the day it was given on');
    is(w.calibrations, 1, "and then the calibration starts");
  }

  // The once-a-day cards of the programme write the day they were answered on.
  {
    const w = lens();
    w.store.add(D - 1, session());
    w.rule.begin();
    is(upId(w), "spin-question", "day 2 opens on the question");
    w.now = D + 1;
    press(w, "Yes, it has");
    is(w.store.current.spinAskedOnDay, D + 1, '"Yes, it has" past midnight is written for the new day');
    is(upId(w), "safety-1", "so the question is not asked a second time that day");
  }
  {
    const w = lens();
    w.store.add(D - 8, session());
    w.store.markSpinAsked(D);
    w.rule.begin();
    is(upId(w), "week-of-sessions", "day 9, the question answered: the week card");
    w.now = D + 1;
    press(w, "OK");
    is(w.store.current.weekShownOnDay, D + 1, "the week card closed past midnight is written for the new day");
  }

  // A stop recorded at any moment before the ring wins.
  {
    const w = lens();
    w.store.markFlatAsked(D);
    w.rule.begin();
    press(w, "None of these");
    is(upId(w), "safety-2", "on the second safety screen");
    w.store.stopForDay("stop-clinician", D);
    press(w, "None of these");
    is(upId(w), "stop-clinician", "a stop recorded before the last answer is shown, not the calibration");
    is(w.calibrations, 0, "and the calibration does not start");
  }
  {
    const w = lens();
    is(toFlatQuestion(w), true, "on the lying-flat question");
    w.store.stopForDay("stop-emergency", D);
    press(w, "No");
    is(upId(w), "stop-emergency", 'the same after "No" to the lying-flat question');
    is(w.calibrations, 0, "with no calibration");
  }

  // A session that runs past midnight is written down on the day it finished.
  {
    const w = lens();
    toFlatQuestion(w);
    press(w, "No");
    w.rule.running();
    w.now = D + 1;
    w.rule.sessionDone(session());
    is(sessionsToday(w.store.current, D + 1).length, 1, "a session that finished past midnight is on the new day's record");
    is(sessionsToday(w.store.current, D).length, 0, "and not on the day before's");
    is(flatQuestionDue(w.store.current, D + 1), true, "so the lying-flat question is still due before the new day's next session");
  }
  return "a Yes past midnight stops the new day; the lying-flat question is not skipped; a standing stop wins over the ring";
});

// ---------------------------------------------------------------- 2. the stops

block("2. Close is not the way a stop is lifted", () => {
  // The lying-flat stop.
  {
    const w = lens();
    toFlatQuestion(w);
    press(w, "Yes");
    is(upId(w), "stop-flat", "the card after Yes to the lying-flat question");
    is(labels(w), "Close | " + SETUP_AGAIN, "it carries Close and the way back to the clinician's setup");
    press(w, "Close");
    is(upId(w), "", "Close leaves nothing up");
    is(w.rule.stage, "idle", "and the flow at rest");
    is(press(w, "Start"), false, "there is no Start to press after Close");
    is(stopHolding(w.store.current, D), "stop-flat", "the stop stands");
    w.rule.begin();
    is(upId(w), "stop-flat", "and the next start shows the same card again");

    // The way on, on purpose.
    is(press(w, SETUP_AGAIN), true, '"' + SETUP_AGAIN + '" can be pressed');
    is(upId(w), "setup", "it opens the setup card");
    is(w.setup.ear, "", "with no ear marked");
    is(w.setup.sessionsADay, 0, "and no count marked");
    is(stopHolding(w.store.current, D), "stop-flat", "opening it lifts nothing");
    send(w, W.ANSWER_START);
    settle(w);
    is(upId(w), "setup", "Start with nothing chosen does nothing");
    is(stopHolding(w.store.current, D), "stop-flat", "and the stop stands");
    press(w, "Left");
    is(w.setup.ear, "left", "the ear is chosen");
    send(w, W.ANSWER_START);
    settle(w);
    is(upId(w), "setup", "Start with only the ear chosen does nothing");
    is(stopHolding(w.store.current, D), "stop-flat", "and the stop still stands");
    press(w, "4");
    send(w, W.ANSWER_START);
    settle(w);
    is(upId(w), "safety-1", "with both chosen, Start goes on to the safety screens");
    is(stopHolding(w.store.current, D), "", "and that is what lifts the stop");
    is(w.store.current.ear, "left", "the ear chosen is the ear kept");
    is(w.store.current.sessionsADay, 4, "and the sessions a day");

    // The lying-flat question was answered that day, and is asked again.
    press(w, "None of these");
    press(w, "None of these");
    is(upId(w), "flat-question", "after the setup is done again the lying-flat question is asked again that day");
  }

  // A blank setup that is left without Start changes nothing.
  {
    const w = lens();
    toFlatQuestion(w);
    press(w, "Yes");
    press(w, SETUP_AGAIN);
    press(w, "Left");
    w.rule.begin();
    is(upId(w), "stop-flat", "a setup card left without Start: the next start shows the stop again");
    is(w.store.current.ear, "right", "and the ear kept is the one from before");
  }

  // The end card.
  {
    const w = lens();
    w.store.add(D - 1, session());
    w.rule.begin();
    press(w, "No, not once");
    is(upId(w), "sessions-end", 'the card after "No, not once"');
    is(labels(w), "Close | " + SETUP_AGAIN, "it carries Close and the way back to the clinician's setup");
    press(w, "Close");
    is(upId(w), "", "Close leaves nothing up");
    is(w.rule.stage, "idle", "and the flow at rest");
    is(w.store.current.ended, true, "the programme is still ended");
    w.rule.begin();
    is(upId(w), "sessions-end", "and the next start shows the end card again");
    press(w, SETUP_AGAIN);
    is(upId(w), "setup", "the second button opens the setup card");
    is(w.setup.ear + "/" + w.setup.sessionsADay, "/0", "with nothing chosen");
    is(w.store.current.ended, true, "opening it lifts nothing");
    press(w, "Right");
    press(w, "2");
    send(w, W.ANSWER_START);
    settle(w);
    is(upId(w), "safety-1", "the setup done again opens on the safety screens");
    is(w.store.current.ended, false, "and lifts the end");
    is(w.store.current.firstDay, -1, "a new setup starts a new programme, as before");
    is(recordDays(w.store.current).length, 1, "and the record stays");
  }

  // A stop for the day has no way round it.
  for (const [screens, card] of [
    [0, "stop-emergency"],
    [1, "stop-clinician"],
  ]) {
    const w = lens();
    w.rule.begin();
    for (let i = 0; i < screens; i += 1) {
      press(w, "None of these");
    }
    press(w, "Yes, one of these");
    is(labels(w), "Close", card + " carries one button, Close");
    send(w, W.ANSWER_SETUP_AGAIN === undefined ? "setup-again" : W.ANSWER_SETUP_AGAIN);
    settle(w);
    is(upId(w), card, card + ": a press it has no button for opens nothing");
    press(w, "Close");
    is(upId(w), "", card + ": Close leaves nothing up");
    w.rule.begin();
    is(upId(w), card, card + ": and the next start shows it again");
  }

  // The memory's side of it.
  {
    const store = new Store(null);
    store.setup("left", 2);
    is(store.setup("", 0), false, "a setup with nothing chosen is refused");
    is(store.setup("left", 0), false, "and one with no count");
    is(store.setup("", 3), false, "and one with no ear");
    is(store.current.ear + "/" + store.current.sessionsADay, "left/2", "and none of them changes what is kept");
    store.markFlatAsked(D);
    store.stopForDay("stop-clinician", D);
    is(store.setup("right", 3), true, "a whole setup is taken");
    is(flatQuestionDue(store.current, D), true, "and resets the lying-flat question for that day");
    is(stopHolding(store.current, D), "stop-clinician", "a stop for the day outlasts a setup done that day");
    is(stopHolding(store.current, D + 1), "", "and ends with its day, as before");
    store.stopUntilSetupDone("stop-flat", D + 1);
    store.setup("right", 3);
    is(stopHolding(store.current, D + 1), "", "the lying-flat stop is the one a setup lifts");
  }
  return "Close goes to rest and the card comes back; only a setup chosen again and Start lifts the stop";
});

// ---------------------------------------------------------------- 3. a failed write

block("3. a safety Yes shows its card whether or not the write succeeds", () => {
  const reach = [
    ["safety-1", (w) => w.rule.begin(), "Yes, one of these", "stop-emergency"],
    [
      "safety-2",
      (w) => {
        w.rule.begin();
        press(w, "None of these");
      },
      "Yes, one of these",
      "stop-clinician",
    ],
    ["flat-question", (w) => toFlatQuestion(w), "Yes", "stop-flat"],
  ];
  for (const [from, go, yes, card] of reach) {
    // The card first, then the write.
    {
      const w = lens();
      go(w);
      w.events.length = 0;
      press(w, yes);
      const shown = w.events.indexOf("show " + card);
      const written = w.events.indexOf("write");
      is(shown >= 0 && written > shown, true, from + ": the stop card is shown before the stop is written (" + w.events.join(", ") + ")");
    }
    // And the card whatever the write does.
    {
      const w = lens();
      go(w);
      w.writesFail = true;
      let threw = "";
      try {
        press(w, yes);
      } catch (e) {
        threw = String(e);
      }
      is(threw, "", from + ": a write that fails does not throw into the Lens");
      is(upId(w), card, from + ": the stop card is up although the write failed");
      is(w.calibrations, 0, from + ": and no ring");
      is(
        w.logs.some((line) => line.indexOf("[otohome] store write failed") === 0),
        true,
        from + ": the failure is logged",
      );
      is(stopHolding(w.store.current, D), card, from + ": the stop holds in memory");
      try {
        press(w, "Close");
        w.rule.begin();
      } catch (e) {
        threw = String(e);
      }
      is(upId(w), card, from + ": and a new start in the same run shows it again");
      is(stopHolding(new Store(w.io).current, D), "", from + ": (the store itself never got it)");
      // The next write that succeeds carries it.
      w.writesFail = false;
      w.store.markWeekShown(D);
      is(stopHolding(new Store(w.io).current, D), card, from + ": the next write that succeeds carries the stop with it");
    }
  }

  // No other answer throws either.
  {
    const w = lens({ fresh: true });
    w.rule.begin();
    w.writesFail = true;
    let threw = "";
    try {
      press(w, "Right");
      press(w, "3");
      send(w, W.ANSWER_START);
      settle(w);
      press(w, "None of these");
      press(w, "None of these");
      press(w, "No");
      w.rule.running();
      w.rule.sessionDone(session());
    } catch (e) {
      threw = String(e);
    }
    is(threw, "", "a whole session with a store that refuses every write throws nothing");
    is(w.calibrations, 1, "and still reaches its ring");
    is(sessionsToday(w.store.current, D).length, 1, "with its record kept for the run");
  }
  return "the card is shown first, a failed write is logged and not thrown, and the stop holds for the run";
});

// ---------------------------------------------------------------- 4. a quick second press

block("4. a Yes that is waiting is not replaced by a later press", () => {
  const reach = [
    ["safety-1", (w) => w.rule.begin(), W.ANSWER_YES, W.ANSWER_NONE, "stop-emergency"],
    [
      "safety-2",
      (w) => {
        w.rule.begin();
        press(w, "None of these");
      },
      W.ANSWER_YES,
      W.ANSWER_NONE,
      "stop-clinician",
    ],
    ["flat-question", (w) => toFlatQuestion(w), W.ANSWER_YES, W.ANSWER_NONE, "stop-flat"],
  ];
  for (const [from, go, yes, other, card] of reach) {
    {
      const w = lens();
      go(w);
      is(upId(w), from, from + " is up");
      send(w, yes);
      w.rule.frame();
      send(w, other);
      settle(w);
      is(upId(w), card, from + ": Yes, then a quick second press: the Yes is what is acted on");
      is(w.calibrations, 0, from + ": and no ring");
    }
    // The other way round the Yes still wins: it is the later press.
    {
      const w = lens();
      go(w);
      send(w, other);
      w.rule.frame();
      send(w, yes);
      settle(w);
      is(upId(w), card, from + ": the other answer, then a quick Yes: the Yes is acted on");
    }
    // The press that was ignored does not hold the Yes back.
    {
      const w = lens();
      go(w);
      send(w, yes);
      w.rule.frame();
      w.rule.frame();
      send(w, other);
      let frames = 2;
      while (upId(w) === from && frames < 20) {
        w.rule.frame();
        frames += 1;
      }
      is(frames, R.PRESS_DELAY_FRAMES, from + ": the Yes is acted on " + R.PRESS_DELAY_FRAMES + " frames after it was pressed, no later");
    }
  }
  return "on both safety screens and the lying-flat question, a waiting Yes stands";
});

// ---------------------------------------------------------------- 5. one order

block("5. a start opens on what opensOn says, and the order is written once", () => {
  // The order is Memory.ts's, which tests/unit/programme.test.mjs checks.
  const rule = readFileSync(join(ROOT, "Assets", "Scripts", "Logic", "FlowRule.ts"), "utf8");
  const flow = readFileSync(join(ROOT, "Assets", "Scripts", "Flow.ts"), "utf8");
  is(/\bopensOn\(/.test(rule), true, "FlowRule.ts asks opensOn what a start opens on");
  is(/\bopensAfterStops\b/.test(rule), false, "FlowRule.ts does not put the order together itself");
  is(/\bopens(On|AfterStops)\b/.test(flow), false, "Flow.ts decides nothing about the order");
  is(/\bthis\.rule\.beginSession\(\)/.test(flow), true, "Flow.ts hands every start to the rule");

  // And what is shown is what opensOn names, over every kind of memory.
  const shownFor = {
    [M.OPENS_END]: "sessions-end",
    [M.OPENS_SPIN]: "spin-question",
    [M.OPENS_WEEK]: "week-of-sessions",
    [M.OPENS_SAFETY]: "safety-1",
  };
  const kinds = {
    "nothing done yet": () => undefined,
    "first session today": (s) => s.add(D, session()),
    "day 2": (s) => s.add(D - 1, session()),
    "day 2, asked": (s) => {
      s.add(D - 1, session());
      s.markSpinAsked(D);
    },
    "day 9": (s) => s.add(D - 8, session()),
    "day 9, asked": (s) => {
      s.add(D - 8, session());
      s.markSpinAsked(D);
    },
    ended: (s) => {
      s.add(D - 1, session());
      s.endProgramme(D);
    },
  };
  const stops = {
    "no stop": () => undefined,
    "an emergency stop today": (s) => s.stopForDay("stop-emergency", D),
    "a clinician stop yesterday": (s) => s.stopForDay("stop-clinician", D - 1),
    "a lying-flat stop": (s) => s.stopUntilSetupDone("stop-flat", D - 1),
  };
  let walked = 0;
  for (const [kind, make] of Object.entries(kinds)) {
    for (const [stop, add] of Object.entries(stops)) {
      for (const later of [0, 1, 7, 40]) {
        const w = lens();
        make(w.store);
        add(w.store);
        w.now = D + later;
        w.rule.beginSession();
        const opens = opensOn(w.store.current, w.now);
        const want = opens === M.OPENS_STOP ? stopHolding(w.store.current, w.now) : shownFor[opens];
        is(upId(w), want, kind + ", " + stop + ", " + later + " days on: opensOn says " + opens);
        walked += 1;
      }
    }
  }

  // A lying-flat stop still standing on day 3: the stop card, though the
  // question of the day is due behind it.
  {
    const w = lens();
    w.store.add(D, session());
    w.now = D + 1;
    w.rule.begin();
    press(w, "Yes, it has");
    press(w, "None of these");
    press(w, "None of these");
    press(w, "Yes");
    is(upId(w), "stop-flat", "day 2: Yes to the lying-flat question");
    press(w, "Close");
    w.now = D + 2;
    w.rule.begin();
    is(upId(w), "stop-flat", "day 3 opens on the lying-flat stop card");
    is(w.rule.stage, "stopped-safety", "as a stop");
    is(M.opensAfterStops(w.store.current, w.now), M.OPENS_SPIN, "though the day question is due behind it");
  }
  return "the rule asks opensOn, and " + walked + " starts over every kind of memory show what it names";
});

// ---------------------------------------------------------------- 6. the follow-up date

block("6. the end card's follow-up date is read against today", () => {
  const LEAD = "24 hours without positional spinning is where the home sessions end. ";
  const TAIL = " If the spinning comes back, contact them before you start again.";
  const first = dayOfDate(2026, 9, 27);
  const w = lens({ day: first });
  w.store.add(first, session());
  w.now = first + 1;
  w.rule.begin();
  press(w, "No, not once");
  is(upId(w), "sessions-end", "the programme ends on 28 September");
  is(
    w.up.card.body,
    LEAD + "Tell your clinician at your follow-up visit, by 27 October." + TAIL,
    "the follow-up is still to come: a day and a month",
  );
  press(w, "Close");
  w.now = dayOfDate(2026, 10, 27);
  w.rule.begin();
  is(
    w.up.card.body,
    LEAD + "Tell your clinician at your follow-up visit, by 27 October." + TAIL,
    "on the day itself it is still to come",
  );
  press(w, "Close");
  w.now = dayOfDate(2026, 12, 1);
  w.rule.begin();
  is(upId(w), "sessions-end", "a start on 1 December is still the end card");
  is(
    w.up.card.body,
    LEAD + "Tell your clinician now; the follow-up visit was due by 27 October 2026." + TAIL,
    "the date has passed: the card says so, with the year",
  );

  // A first session in December: the follow-up is next year's.
  const y = lens({ day: dayOfDate(2026, 12, 15) });
  y.store.add(y.now, session());
  y.now += 1;
  y.rule.begin();
  press(y, "No, not once");
  is(
    y.up.card.body,
    LEAD + "Tell your clinician at your follow-up visit, by 15 January 2027." + TAIL,
    "a follow-up in the next year is written with its year",
  );
  y.now = dayOfDate(2027, 1, 2);
  press(y, "Close");
  y.rule.begin();
  is(
    y.up.card.body,
    LEAD + "Tell your clinician at your follow-up visit, by 15 January." + TAIL,
    "and once that year has come, without it",
  );
  return "still to come: a day and a month; another year: with the year; passed: now, and when it was due";
});

console.log("");
console.log(checks + " comparisons, " + failures + " failures");
if (failures > 0) {
  process.exit(1);
}
console.log("the flow decides as written");
