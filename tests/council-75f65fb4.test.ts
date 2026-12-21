import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-204: idioms with a determiner are not occasion anchors", () => {
  for (const q of [
    "Friday\nI wore my boots at the last minute",
    "Friday, I wore my lucky socks for the last time",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // Real occasion anchors and bare "last time" still point ahead.
  assert.equal(
    requestedDay("Dinner Friday\nI wore the red dress to the previous dinner", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("Job interview Friday\nLast time I wore my grey suit", MON),
    "2026-12-25",
  );
});

test("CRIT-205/208: an anchored clause never shadows an unanchored past clause", () => {
  for (const q of [
    "Friday, instead of the dress she wore last week, I wore jeans",
    "I wore jeans, boots on Friday, I wore flats last week",
    "I wore jeans, boots on Friday\nLast time I wore flats",
    "I wore jeans, boots on Friday, what if I wore the flats from last week?",
    "Friday, last week I wore jeans, I wore boots",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // Only anchored clauses: the weekday stays ahead.
  assert.equal(
    requestedDay("Interview Friday, I wore jeans last week", MON),
    "2026-12-25",
  );
});

test("CRIT-206: a duration inside the day is not an earlier occasion", () => {
  assert.equal(
    requestedDay(
      "This Friday, I wore boots for the last 30 minutes of my shift",
      MON,
    ),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("Friday\nI wore boots for the last two hours", MON),
    "2026-12-18",
  );
});

test("CRIT-207: a contrast with a factual restriction stays a statement", () => {
  assert.equal(
    requestedDay("I wore boots, but this Friday only", MON),
    "2026-12-18",
  );
  assert.equal(requestedDay("I wore boots, but Friday only", MON), "2026-12-18");
});

test("CRIT-209: the contrast guard covers bare weekdays and 'but on this <day>'", () => {
  for (const q of [
    "I wore jeans, but Friday — what if I wore boots instead?",
    "I wore jeans\nbut Friday — what if I wore boots instead?",
    "I wore jeans, but on this Friday — what if I wore boots instead?",
    "I wore jeans, but this Friday — what if I wore boots instead?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // A contrast AFTER the weekday leaves the list factual.
  assert.equal(
    requestedDay("I wore jeans, boots Friday but what if I wore flats?", MON),
    "2026-12-18",
  );
});
