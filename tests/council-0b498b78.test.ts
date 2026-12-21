import { test } from "node:test";
import assert from "node:assert/strict";
import { recordStatement, requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-222/225/226: a request cue in the bare-weekday clause still frames the request", () => {
  for (const q of [
    "I need an outfit for Friday, like the dress she wore",
    "What to wear Friday, I wore jeans all week",
    "Any ideas for Friday, I wore jeans all week",
    "Need an outfit for Friday, I wore jeans all week",
    "Which coat for Friday, I wore my parka all week?",
    "What about Friday, I wore jeans all week?",
    "I need an outfit for Friday, I wore jeans",
    "Need an outfit Friday, I wore jeans",
    "I want something different for Friday, I wore jeans",
    "For Friday suggest an outfit, I wore jeans",
    "Suggest an outfit for Friday, I wore jeans",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // Subordinators and the bare noun "outfit" still describe a statement.
  for (const q of [
    "When I got home Friday, I wore my slippers",
    "Where we ate Friday, I wore my green dress",
    "Outfit Friday, I wore jeans",
    "For my Friday outfit, I wore boots",
    "Show and tell Friday, I wore my cardigan",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});

test("CRIT-223/227: a contracted future after a verbless contrasted weekday is a planning cue", () => {
  for (const q of [
    "She wore jeans, but this Friday, it'll be too cold for denim",
    "I wore jeans, but Friday, it'll be too cold for denim",
    "I wore jeans, but this Friday, it'll be too cold for denim",
    "I wore jeans, but on Friday, it'll rain",
    "I wore jeans, but Friday\nit'll be freezing",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // A later anchored clause still does not reach back (CRIT-218).
  assert.equal(
    requestedDay(
      "I wore jeans, but Friday was the only day, I'll switch to boots next week",
      MON,
    ),
    "2026-12-18",
  );
});

test("CRIT-224: 'show and tell' folds before the event noun 'show' is stripped", () => {
  const q =
    "Friday, instead of the dress she wore to the show and tell I wore jeans";
  assert.equal(recordStatement(q), q);
  assert.equal(requestedDay(q, MON), "2026-12-18", q);
  assert.equal(
    requestedDay("Show and tell Friday, I wore my cardigan", MON),
    "2026-12-18",
  );
});
