import { test } from "node:test";
import assert from "node:assert/strict";
import { hypotheticalWear, requestedDay, sentenceStop } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-178/180/182: a decimal size is not a sentence stop for tense analysis", () => {
  for (const q of [
    "I wore size 8.5 boots Friday",
    "I wore size 8.5 boots Friday.",
    "I wore size 8.5 boots this Friday.",
    "I wore size 8.5 boots, jacket this Friday.",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
    assert.equal(hypotheticalWear(q), false, q);
  }
  for (const q of [
    "Suppose size 8.5 boots, I wore them Friday.",
    "What if size 8.5 boots, I wore them Friday?",
  ]) {
    assert.equal(hypotheticalWear(q), true, q);
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // The shared stop still splits ordinary sentences and keeps decimals.
  assert.deepEqual("Size 8.5 boots. I wore them Friday".split(sentenceStop), [
    "Size 8.5 boots",
    " I wore them Friday",
  ]);
});

test("CRIT-179: a later 'what if' musing does not suppress a real I-wore statement", () => {
  for (const q of [
    "I wore boots Friday, what if I had worn loafers instead?",
    "I wore boots Friday, what if I wore flats?",
  ]) {
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});

test("CRIT-181: an anchored first-person clause still outranks a third-person comparison", () => {
  assert.equal(
    requestedDay(
      "This Friday, the dress she wore, or the boots I wore last week?",
      MON,
    ),
    "2026-12-25",
  );
  // CRIT-175 guard: an unanchored first-person statement is still preferred.
  assert.equal(
    requestedDay(
      "This Friday, instead of the sneakers I was wearing last week, I wore boots.",
      MON,
    ),
    "2026-12-18",
  );
});

test("CRIT-183: requestedDay branches agree with hypotheticalWear", () => {
  for (const q of [
    "This Friday, I was wearing boots, what if I wore flats?",
    "I was wearing boots this Friday, what if I wore flats?",
  ]) {
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // A bare weekday after the opened musing belongs to the musing: the gate
  // stays closed, but the raw question's planning day points ahead (CRIT-188
  // contract, extended to the bare-weekday branch by CRIT-191/193).
  const bare = "I was wearing boots, what if I wore flats, Friday?";
  assert.equal(hypotheticalWear(bare), false);
  assert.equal(requestedDay(bare, MON), "2026-12-25");
  // A past weekday clause whose only first-person clause is opened defers
  // to the sentence-wide contract in the clausePast branch too.
  const q = "This Friday she wore flats, suppose I wore boots?";
  assert.equal(hypotheticalWear(q), true);
  assert.equal(requestedDay(q, MON), "2026-12-25");
});
