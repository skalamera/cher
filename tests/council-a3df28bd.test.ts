import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-140: a purpose 'for' is not a request cue around 'this <day>'", () => {
  for (const q of [
    "For work this Friday, I wore jeans",
    "I wore jeans, boots and a sweater this Friday for work",
    "I wore jeans, a jacket for warmth, and boots this Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // "for this <day>" still frames a request.
  assert.equal(
    requestedDay(
      "For this Friday, suggest an outfit different from what I wore last week",
      MON,
    ),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I wore jeans last week, I need something for this Friday", MON),
    "2026-12-25",
  );
});

test("CRIT-141: 'last' modifying an item is not a time anchor", () => {
  assert.equal(
    requestedDay("I wore my last clean shirt, jeans and boots this Friday", MON),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("I wore my previous favourite, jeans and boots this Friday", MON),
    "2026-12-18",
  );
  // Real time anchors still keep the past clause to its own time.
  for (const q of [
    "I wore jeans last week, interview this Friday",
    "I wore jeans last night, interview this Friday",
    "I wore jeans two days ago, interview this Friday",
    "This Friday, I wore jeans last Monday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
});

test("CRIT-142: a past clause after the 'this <day>' clause counts whatever its preposition", () => {
  for (const q of [
    "This Friday for the gala, I wore my tux",
    "This Friday for work, I wore jeans and boots",
    "This Friday about noon, I wore jeans",
    "For this Friday, I wore jeans",
    "This Friday at the gala, I wore my tux",
    "This Friday, I wore jeans",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // A request clause ahead of the weekday still ignores an anchored past clause.
  assert.equal(
    requestedDay("Suggest an outfit for this Friday, I wore jeans last week", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay("I need an outfit for this Friday, I wore jeans last week", MON),
    "2026-12-25",
  );
});

test("CRIT-143: clauses after 'this <day>' obey the anchor and request guards", () => {
  for (const q of [
    "Interview this Friday, I wore jeans last week",
    "I wore jeans last week, interview this Friday",
    "This Friday, suggest an outfit different from what I wore last week",
    "This Friday, I need something different from what I wore",
    "This Friday, what about what I wore?",
    "This Friday, can I wear the jeans I wore Monday?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // A direct statement after the weekday still reads as past.
  assert.equal(requestedDay("Interview this Friday, I wore jeans", MON), "2026-12-18");
  assert.equal(requestedDay("This Friday, I wore jeans, it rained", MON), "2026-12-18");
  // A modal after the statement still vetoes.
  assert.equal(
    requestedDay("This Friday, I wore jeans, should I again?", MON),
    "2026-12-25",
  );
});
