import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-144/146: request words inside the past statement do not veto it", () => {
  for (const q of [
    "This Friday, I wore my favorite outfit",
    "This Friday, I wore something blue",
    "This Friday, I wore something warm",
    "This Friday, I wore my new outfit",
    "This Friday, I wore jeans to the show",
    "This Friday, I wore jeans when it rained",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // A request word AHEAD of the past verb still vetoes (CRIT-143 guards).
  for (const q of [
    "This Friday, what about what I wore?",
    "This Friday, I need something different from what I wore",
    "This Friday, for the party, suggest something other than what I wore",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
});

test("CRIT-145/149: a request cue in the weekday clause keeps 'this <day>' forward", () => {
  for (const q of [
    "Suggest an outfit for this Friday, excluding the jeans I wore",
    "Suggest an outfit for this Friday, I wore jeans",
    "I need an outfit for this Friday, I wore jeans",
    "What to wear this Friday, I wore jeans",
    "Pick a look for this Friday, I already wore boots",
    "This Friday I need an outfit, I wore jeans",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // Prepositional frames alone are not requests (CRIT-142 direct statements).
  for (const q of [
    "For this Friday, I wore jeans",
    "This Friday about noon, I wore jeans",
    "Interview this Friday, I wore jeans",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});

test("CRIT-147: 'for this <noun>' is a purpose phrase, not the 'for this <day>' cue", () => {
  for (const q of [
    "This Friday, for this event, I wore jeans",
    "This Friday, I wore a jacket for this event",
    "I wore jeans, a jacket for this event, and boots this Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // "for this <day>" still frames a request.
  assert.equal(
    requestedDay("I wore jeans last week, I have a look for this Friday", MON),
    "2026-12-25",
  );
});

test("CRIT-148: quantified past durations anchor the past clause", () => {
  for (const q of [
    "I wore jeans for the last two weeks, interview this Friday",
    "I wore jeans the last 3 days, interview this Friday",
    "I wore jeans for the last few nights, interview this Friday",
    "Interview this Friday, I wore jeans the previous two weekends",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // Item-modifying 'last' is still not an anchor.
  for (const q of [
    "I wore my last clean shirt, jeans and boots this Friday",
    "I wore my last two shirts, jeans and boots this Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});
