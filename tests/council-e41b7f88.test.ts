import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay, wornLookupDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-132/134: 'This <day>, I wore ...' reads the past clause that follows", () => {
  assert.equal(requestedDay("This Friday, I wore my jeans", MON), "2026-12-18");
  assert.equal(requestedDay("This Friday, I wore jeans", MON), "2026-12-18");
  assert.equal(requestedDay("this friday, I wore jeans", MON), "2026-12-18");
  // Clause order no longer flips the answer.
  assert.equal(requestedDay("I wore jeans this Friday", MON), "2026-12-18");
  // A modal after the weekday still vetoes the past reading.
  assert.equal(
    requestedDay("This Friday, can I wear the jeans I wore Monday?", MON),
    "2026-12-25",
  );
  // A past verb in an earlier clause still does not reach a new request.
  assert.equal(
    requestedDay(
      "I wore jeans last week, suggest a different outfit for this Friday",
      MON,
    ),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I wore jeans last week, what about this Friday?", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I wore jeans last week, I need something for this Friday", MON),
    "2026-12-25",
  );
  assert.equal(wornLookupDay("What did I wear this Friday?", MON), "2026-12-18");
});

test("CRIT-133: a list comma keeps 'I wore' in scope for 'this <day>'", () => {
  assert.equal(
    requestedDay("I wore jeans, boots and a sweater this Friday", MON),
    "2026-12-18",
  );
  assert.equal(requestedDay("I wore jeans, boots this Friday", MON), "2026-12-18");
  assert.equal(requestedDay("I wore jeans and boots this Friday", MON), "2026-12-18");
  // The unmodified list case (CRIT-128) is unchanged.
  assert.equal(
    requestedDay("I wore jeans, boots and a sweater on Friday", MON),
    "2026-12-18",
  );
  // A modal in the list sentence still vetoes.
  assert.equal(
    requestedDay("I wore jeans, and can wear boots, this Friday", MON),
    "2026-12-25",
  );
  // Explicit forward modifiers never consult the sentence.
  assert.equal(
    requestedDay("I wore jeans, boots and a sweater next Friday", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I wore jeans, boots and a sweater coming Friday", MON),
    "2026-12-25",
  );
});
