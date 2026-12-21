import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay, wornLookupDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21
const FRI = new Date(2026, 11, 25, 12); // Friday 2026-12-25

test("CRIT-130: an explicit forward modifier beats a past verb in an earlier clause", () => {
  for (const mod of ["this coming", "coming", "upcoming", "this"]) {
    assert.equal(
      requestedDay(
        `I wore jeans last week, suggest a different outfit for ${mod} Friday`,
        MON,
      ),
      "2026-12-25",
      mod,
    );
  }
  // next/coming/upcoming on the day itself mean a week out; "this" means today.
  assert.equal(requestedDay("What should I wear coming Friday?", FRI), "2027-01-01");
  assert.equal(requestedDay("Outfit for upcoming Friday", FRI), "2027-01-01");
  assert.equal(requestedDay("Outfit for this Friday", FRI), "2026-12-25");
  // "this <day>" still reads a past cue in its own clause and in worn lookups.
  assert.equal(requestedDay("I wore jeans this Friday", MON), "2026-12-18");
  assert.equal(wornLookupDay("What did I wear this Friday?", MON), "2026-12-18");
  assert.equal(wornLookupDay("What did I wear coming Friday?", MON), "2026-12-25");
});

test("CRIT-131: deferred sentence scan keeps the clause/sentence tense rules", () => {
  // Explicit modifiers and worn lookups never consult the sentence.
  assert.equal(requestedDay("I wore jeans, so for next Friday?", MON), "2026-12-25");
  assert.equal(wornLookupDay("Jeans, boots. Friday?", MON), "2026-12-18");
  // Cue-less comma clause still defers to its sentence; a modal there vetoes.
  assert.equal(requestedDay("I wore jeans, boots on Friday", MON), "2026-12-18");
  assert.equal(
    requestedDay("I wore jeans, and can wear boots, on Friday", MON),
    "2026-12-25",
  );
  // No comma: the clause is the sentence, so nothing changes.
  assert.equal(requestedDay("What should I wear Friday", MON), "2026-12-25");
  assert.equal(requestedDay("I wore my coat Friday", MON), "2026-12-18");
});
