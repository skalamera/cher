import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-198: a non-comma musing after a factual 'this <day>' list cannot move it forward", () => {
  assert.equal(
    requestedDay(
      "I wore jeans, boots and a sweater this Friday but what if I wore flats instead?",
      MON,
    ),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("I wore jeans, boots this Friday - what if I wore flats?", MON),
    "2026-12-18",
  );
  // Comma form was already correct and must stay so.
  assert.equal(
    requestedDay("I wore jeans, boots this Friday, what if I wore flats?", MON),
    "2026-12-18",
  );
});

test("CRIT-199: a newline between the weekday and a past statement keeps the past day", () => {
  assert.equal(requestedDay("Friday\nI wore boots", MON), "2026-12-18");
  assert.equal(requestedDay("Friday\nI wore my blue dress", MON), "2026-12-18");
  assert.equal(
    requestedDay("This Friday\nI wore my navy suit", MON),
    "2026-12-18",
  );
  assert.equal(requestedDay("On Friday\nI wore my coat", MON), "2026-12-18");
  // A musing after the newline still points ahead.
  assert.equal(
    requestedDay("this Friday\nwhat if I wore flats?", MON),
    "2026-12-25",
  );
});

test("CRIT-200: the cue check reads the weekday's own clause, not across a newline", () => {
  assert.equal(
    requestedDay("This Friday\nI wore my new outfit, boots", MON),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("This Friday, I wore my new outfit, boots", MON),
    "2026-12-18",
  );
  // Requests in the weekday clause itself still look forward.
  assert.equal(
    requestedDay("Suggest an outfit for this Friday, I wore jeans", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I wore jeans, this Friday I need an outfit", MON),
    "2026-12-25",
  );
});
