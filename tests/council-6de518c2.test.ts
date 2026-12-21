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

test("CRIT-188: the raw question keeps its planning day after an unopened statement", () => {
  const q =
    "I wore boots last week, what if I wore flats for my upcoming meeting this Friday?";
  // The AI path fetches weather and events for requestedDay(q).
  assert.equal(needsContext(q), true);
  assert.equal(requestedDay(q, MON), "2026-12-25");
  // The Record path still uses the factual prefix, never a future day.
  assert.equal(hypotheticalWear(q), false);
  assert.equal(recordText(q), "I wore boots last week");
  assert.ok(requestedDay(recordText(q), MON) <= "2026-12-21");
  // Fully hypothetical and third-person sentences are unchanged.
  assert.equal(
    requestedDay("Suppose I wore boots this Friday, which dress fits?", MON),
    "2026-12-25",
  );
  assert.equal(requestedDay("Suppose she wore boots, Friday?", MON), "2026-12-25");
});

test("CRIT-189: an opener after a conjunction, dash, parenthesis or newline starts the musing", () => {
  for (const q of [
    "I wore boots Friday but what if I wore flats tomorrow?",
    "I wore boots Friday and what if I wore flats tomorrow?",
    "I wore boots Friday - what if I wore flats tomorrow?",
    "I wore boots Friday – what if I wore flats tomorrow?",
    "I wore boots Friday\nwhat if I wore flats tomorrow?",
    "I wore boots Friday (what if I wore flats tomorrow?)",
    "I wore boots Friday, but what if I wore flats tomorrow?",
    "I wore boots Friday but suppose I had worn loafers tomorrow?",
  ]) {
    // Still a statement with a musing: the gate opens on the prefix only.
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(recordText(q), "I wore boots Friday", q);
    assert.doesNotMatch(recordText(q), /flats|loafers|tomorrow/i, q);
    assert.equal(requestedDay(recordText(q), MON), "2026-12-18", q);
  }
  // A sentence that opens with the conjunction form is a question.
  for (const q of [
    "But what if I wore flats tomorrow?",
    "And suppose I wore flats this Friday?",
  ]) {
    assert.equal(hypotheticalWear(q), true, q);
    assert.equal(recordText(q), "", q);
  }
  assert.equal(
    requestedDay("But what if I wore flats this Friday?", MON),
    "2026-12-25",
  );
  // Courtesy and memory qualifiers after a conjunction are not openers.
  for (const q of [
    "And if it helps, I wore boots Friday",
    "I wore boots Friday and if I remember correctly a hat",
  ]) {
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(recordText(q), q, q);
    assert.equal(requestedDay(recordText(q), MON), "2026-12-18", q);
  }
});
