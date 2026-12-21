import { test } from "node:test";
import assert from "node:assert/strict";
import { hypotheticalWear, requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-159/163: 'what if I wore' is a hypothetical opener for both callers", () => {
  for (const q of [
    "What if I wore boots?",
    "What if I wore boots this Friday?",
    "What if I wore boots, jacket this Friday?",
    "This Friday, what if I wore boots?",
  ]) {
    assert.ok(/\bi wore/i.test(q), q);
    assert.equal(hypotheticalWear(q), true, q);
  }
  // The listed branch and the same-clause path resolve forward too.
  for (const q of [
    "What if I wore boots, jacket this Friday?",
    "What if I wore boots this Friday?",
    "This Friday, what if I wore boots?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
});

test("CRIT-160: a third-person past verb ahead of the clause does not hide the opener", () => {
  const q = "She wore flats, suppose I wore boots, which dress fits?";
  assert.ok(/\bi wore/i.test(q));
  assert.equal(hypotheticalWear(q), true);
  // Without an opener the first-person clause is still a statement.
  assert.equal(hypotheticalWear("She wore flats, I wore boots"), false);
  // Other past forms keep the first past clause as the anchor.
  assert.equal(hypotheticalWear("Suppose I had worn boots, which dress fits?"), true);
});

test("CRIT-161: 'if it helps' is a courtesy, not a condition on the wearing", () => {
  const q = "If it helps, this Friday, I wore jeans";
  assert.equal(hypotheticalWear(q), false);
  assert.equal(requestedDay(q, MON), "2026-12-18");
  // The memory exception and the real conditional are unchanged.
  assert.equal(hypotheticalWear("If I remember correctly I wore boots"), false);
  assert.equal(hypotheticalWear("If I wore jeans, boots this Friday?"), true);
});

test("CRIT-162: same-clause and bare-weekday hypotheticals resolve forward", () => {
  for (const q of [
    "Suppose I wore boots this Friday, which dress fits?",
    "If I wore boots this Friday, which dress fits?",
    "Suppose, for the show, I wore boots this Friday?",
    "Friday, suppose I wore boots, which dress fits?",
    "Suppose I wore boots, jacket Friday?",
  ]) {
    assert.equal(hypotheticalWear(q), true, q);
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // Plain statements on those paths still look back.
  for (const q of [
    "I wore boots this Friday",
    "I wore boots, jacket Friday",
    "Friday, I wore boots, which dress fits?",
    "If I remember correctly I wore boots this Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});
