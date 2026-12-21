import { test } from "node:test";
import assert from "node:assert/strict";
import { hypotheticalWear, recordStatement, requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-228/230/232: declarative cue words and subordinators in the bare-weekday clause keep the statement past", () => {
  for (const q of [
    "On Friday when I got home, I wore my slippers",
    "Friday when I got home, I wore my slippers",
    "On Friday where we ate, I wore my green dress",
    "For the art show on Friday, I wore boots",
    "At the Friday show, I wore my black dress",
    "For Friday's show, I wore my black dress",
    "I think Friday, I wore jeans",
    "I think on Friday, I wore jeans",
    "Something came up Friday, I wore jeans",
    "Anything goes Friday, I wore jeans",
    "Who knew Friday, I wore jeans",
    "Then when I got home Friday, I wore my slippers",
  ]) {
    assert.equal(recordStatement(q), q, q);
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // Real request framings still point ahead.
  for (const q of [
    "Suggest an outfit for Friday, I wore jeans",
    "So, suggest an outfit for Friday, I wore jeans",
    "I need an outfit for Friday, like the dress she wore",
    "I want something different for Friday, I wore jeans",
    "What about Friday, I wore jeans all week?",
    "Which coat for Friday, I wore my parka all week?",
    "Any ideas for Friday, I wore jeans all week",
    "For Friday suggest an outfit, I wore jeans",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
});

test("CRIT-231: the weekday-clause request vetoes the earlier past clause too", () => {
  for (const q of [
    "I wore jeans, I need an outfit for Friday, like the dress she wore",
    "I wore jeans, I need an outfit for Friday",
    "I wore jeans, what about Friday?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // A plain item list ahead of the weekday is still a statement.
  assert.equal(
    requestedDay("I wore jeans, boots on Friday, I wore flats last week", MON),
    "2026-12-18",
  );
});

test("CRIT-229: the Record text stops ahead of a contrasted planning clause", () => {
  for (const q of [
    "I wore jeans, but Friday, it’ll be too cold for denim",
    "I wore jeans, but Friday, it'll be too cold for denim",
    "I wore jeans, but on Friday, it'll rain",
  ]) {
    // Planning still points ahead for chat context...
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    // ...while the record is the undated fact, dated today.
    assert.equal(recordStatement(q), "I wore jeans", q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-21", q);
  }
  // A restriction is not a planning clause and stays in the record.
  const kept = "I wore boots, but for Friday only";
  assert.equal(recordStatement(kept), kept);
});

test("CRIT-233: a whitespace-only clause between the contrasted weekday and the contraction is no clause", () => {
  for (const q of [
    "I wore jeans, but Friday, \nit'll be too cold",
    "I wore jeans, but Friday\n \nit'll be too cold",
    "I wore jeans, but Friday, it'll be too cold for denim",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
});
