import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-135/139: a request opening after 'this <day>' in its clause stays forward", () => {
  assert.equal(
    requestedDay("I wore jeans last week, this Friday I need an outfit for work", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I wore jeans last week, this Friday I need a new outfit", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I wore jeans last week, this Friday suggest a different outfit", MON),
    "2026-12-25",
  );
});

test("CRIT-136/139: a 'this <day>' request clause ignores a past clause after it", () => {
  assert.equal(
    requestedDay(
      "For this Friday, suggest an outfit different from what I wore last week",
      MON,
    ),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("Suggest an outfit for this Friday, I wore jeans last week", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I need an outfit for this Friday, I wore jeans last week", MON),
    "2026-12-25",
  );
  // A direct past statement about the day still counts.
  assert.equal(requestedDay("This Friday, I wore jeans", MON), "2026-12-18");
});

test("CRIT-137: an anchored past clause does not reach an event noun + 'this <day>'", () => {
  for (const q of [
    "I wore jeans last week, dinner party this Friday",
    "I wore jeans last week, thoughts on this Friday?",
    "I wore jeans last week, date night this Friday, ideas?",
    "I wore my blue suit last week, and a wedding this Friday",
    "I wore jeans last week, interview this Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // CRIT-133 bare item lists still read as past.
  assert.equal(
    requestedDay("I wore jeans, boots and a sweater this Friday", MON),
    "2026-12-18",
  );
  assert.equal(requestedDay("I wore jeans, boots this Friday", MON), "2026-12-18");
});

test("CRIT-138: a request clause between the past verb and 'this <day>' blocks it", () => {
  assert.equal(
    requestedDay(
      "I wore jeans last week, suggest a shirt, pants and shoes to wear this Friday",
      MON,
    ),
    "2026-12-25",
  );
  // Same shape without the time anchor: the intervening request still governs.
  assert.equal(
    requestedDay("I wore jeans, suggest a shirt, pants and shoes to wear this Friday", MON),
    "2026-12-25",
  );
});
