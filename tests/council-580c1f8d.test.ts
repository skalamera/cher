import { test } from "node:test";
import assert from "node:assert/strict";
import { hypotheticalWear, recordStatement, requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-234/240: a trailing weekday request is cut from the record, not dated to the planning day", () => {
  for (const q of [
    "I wore jeans, what about Friday?",
    "I wore jeans, I need an outfit for Friday",
    "I wore jeans, I need an outfit for Friday, like the dress she wore",
    "I wore jeans, how about Friday?",
    "I wore jeans, I need shoes for Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(recordStatement(q), "I wore jeans", q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-21", q);
  }
});

test("CRIT-235/238: a contrasted weekday clause that is itself a past wear stays in the record", () => {
  for (const q of [
    "I wore jeans, but Friday, I wore boots I'll never wear again",
    "I wore jeans, but Friday, I wore the boots you'll love",
    "I wore jeans, but Friday I wore the coat I'll keep",
  ]) {
    assert.equal(recordStatement(q), q, q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-18", q);
  }
});

test("CRIT-236/239: same-clause, newline and empty-separator planning clauses are cut alike", () => {
  for (const q of [
    "I wore jeans, but Friday, , it'll be cold enough for boots",
    "I wore jeans, but Friday, \nit'll be too cold",
    "I wore jeans, but Friday\n \nit'll be too cold",
    "I wore jeans, but Friday it'll be too cold",
    "I wore jeans, but this Friday it'll be too cold",
    "I wore jeans, but on Friday it'll rain",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    assert.equal(recordStatement(q), "I wore jeans", q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-21", q);
  }
});

test("CRIT-237/241: need/want objects, weekday-fronted and how-about framings point ahead", () => {
  for (const q of [
    "For Friday pick a dress, I wore jeans",
    "For Friday please suggest an outfit, I wore jeans",
    "I need shoes for Friday, I wore jeans",
    "I need help for Friday, I wore jeans",
    "I need ideas for Friday, I wore jeans",
    "I want boots for Friday, I wore jeans",
    "I want to wear a dress Friday, I wore jeans",
    "For Friday I need an outfit, I wore jeans",
    "On Friday I need an outfit, I wore jeans",
    "Friday I need an outfit, I wore jeans",
    "For Friday pick an outfit, I wore jeans",
    "How about Friday, I wore jeans?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // Declaratives are still statements.
  for (const q of [
    "I think Friday, I wore jeans",
    "Something came up Friday, I wore jeans",
    "Outfit Friday, I wore jeans",
    "Show and tell was Friday, I wore jeans",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
    assert.equal(recordStatement(q), q, q);
  }
});
