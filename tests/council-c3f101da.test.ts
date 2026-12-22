import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hypotheticalWear,
  needsContext,
  recordStatement,
  requestedDay,
  sentenceStop,
} from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

// Mirrors the Record sentence filter in app/page.tsx.
const recordText = (q: string) =>
  q.split(sentenceStop).map(recordStatement).filter(Boolean).join(". ");

test("CRIT-191/193: a non-comma opener lead keeps the musing's planning day", () => {
  for (const q of [
    "I wore boots last week but what if I wore flats for my upcoming meeting this Friday?",
    "I wore boots last week and what if I wore flats for my meeting this Friday?",
    "I wore boots last week - what if I wore flats for my meeting this Friday?",
    "I wore boots last week – what if I wore flats for my meeting this Friday?",
    "I wore boots last week\nwhat if I wore flats for my meeting this Friday?",
    "I wore boots last week (what if I wore flats for my meeting this Friday?)",
    "I wore boots last week ----- what if I wore flats for my meeting this Friday?",
    // The same gap in the "this <day>" list branch.
    "I wore boots but what if I wore flats, this Friday?",
    "I wore boots - what if I wore flats, this Friday?",
  ]) {
    assert.equal(needsContext(q), true, q);
    // The AI path fetches weather and events for requestedDay(q).
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    // The Record path is unchanged: factual prefix only, never a future day.
    assert.equal(hypotheticalWear(q), false, q);
    assert.match(recordText(q), /^I wore boots( last week)?$/, q);
    assert.ok(requestedDay(recordText(q), MON) <= "2026-12-21", q);
  }
});

test("CRIT-191/193: a bare weekday after an opened musing points ahead", () => {
  for (const q of [
    "I wore boots last week, what if I wore flats, Friday?",
    "I wore boots, what if I wore flats, Friday?",
    "I wore boots last week but what if I wore flats, Friday?",
    "I wore boots -- what if I wore flats, Friday?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    assert.equal(hypotheticalWear(q), false, q);
    assert.ok(requestedDay(recordText(q), MON) <= "2026-12-21", q);
  }
});

test("CRIT-191/193: a musing after a factual weekday cannot move it forward", () => {
  for (const q of [
    "I wore boots Friday but what if I wore flats?",
    "I wore boots Friday, what if I wore flats?",
    "I wore boots Friday - suppose I had worn loafers?",
    "I wore boots Friday, jacket, but what if I wore flats?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
    assert.equal(requestedDay(recordText(q), MON), "2026-12-18", q);
  }
  // Unopened lists and statements with "this <day>" still read as past.
  assert.equal(
    requestedDay("I wore boots, jacket this Friday", MON),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("I wore jeans, boots and a sweater this Friday", MON),
    "2026-12-18",
  );
});

test("CRIT-192: clause splitting is linear in a pasted separator run", () => {
  const parse = (q: string) => {
    requestedDay(q, MON);
    recordText(q);
    hypotheticalWear(q);
    requestedDay(recordText(q), MON);
  };
  // Fastest of several batches: background load (e.g. other agents running
  // during a council session) can only slow a batch down, never speed it up,
  // so the minimum is the stable measure of the algorithm's cost.
  const timed = (q: string, reps: number) => {
    for (let i = 0; i < 3; i++) parse(q);
    let best = Infinity;
    for (let b = 0; b < 7; b++) {
      const t0 = performance.now();
      for (let i = 0; i < reps; i++) parse(q);
      best = Math.min(best, (performance.now() - t0) / reps);
    }
    return best;
  };
  for (const sep of ["-", " ", "–", "and "]) {
    const q = (n: number) =>
      "I wore boots " +
      sep.repeat(n) +
      " Friday but what if I wore flats tomorrow?";
    // The parse result is unaffected by the run.
    assert.equal(
      recordText(q(4096)),
      "I wore boots " + sep.repeat(4096) + " Friday",
    );
    assert.equal(hypotheticalWear(q(4096)), false);
    const small = timed(q(256), 20);
    const large = timed(q(4096), 5);
    // 16x the input: quadratic was ~250x slower, linear stays within ~16x
    // plus noise. Generous bound so CI jitter cannot trip it.
    assert.ok(
      large < Math.max(small * 48, 15),
      `${JSON.stringify(sep)}: 256 -> ${small.toFixed(3)} ms, 4096 -> ${large.toFixed(3)} ms`,
    );
    assert.ok(
      large < 60,
      `${JSON.stringify(sep)}: 4096 took ${large.toFixed(2)} ms`,
    );
  }
});

test("CRIT-192: a lead run splits once, never leaking bare leads into the record", () => {
  for (const [q, fact] of [
    [
      "I wore boots Friday ----- what if I wore flats tomorrow?",
      "I wore boots Friday",
    ],
    [
      "I wore boots Friday and - what if I wore flats tomorrow?",
      "I wore boots Friday",
    ],
    [
      "I wore boots Friday and so what if I wore flats tomorrow?",
      "I wore boots Friday",
    ],
    [
      "I wore boots Friday, but what if I wore flats tomorrow?",
      "I wore boots Friday",
    ],
    ["But what if I wore flats tomorrow?", ""],
    ["--- say I wore boots this Friday, which dress fits?", ""],
  ] as const) {
    assert.equal(recordText(q), fact, q);
  }
  assert.equal(
    hypotheticalWear("--- say I wore boots this Friday, which dress fits?"),
    true,
  );
});
