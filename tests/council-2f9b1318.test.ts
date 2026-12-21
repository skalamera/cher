import { test } from "node:test";
import assert from "node:assert/strict";
import { recordStatement, requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-217: descriptive words ahead of a bare-weekday statement are not request cues", () => {
  for (const q of [
    "Friday, at about noon, I wore boots",
    "For my Friday outfit, I wore boots",
    "Friday, here's what I wore: boots and jeans",
    "Friday, this is what I wore: boots",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-18", q);
  }
  // The question word still frames a request.
  for (const q of [
    "I wore jeans, but Friday, what about what I wore?",
    "Friday, what about what I wore?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
});

test("CRIT-218: a contracted future in a later anchored clause does not move the weekday", () => {
  const q =
    "I wore jeans, but Friday was the only day, I'll switch to boots next week";
  assert.equal(requestedDay(q, MON), "2026-12-18", q);
  assert.equal(recordStatement(q), q);
  // The contraction in the weekday's own clause is still a planning cue.
  assert.equal(
    requestedDay("I wore jeans, but Friday it'll be too cold for denim", MON),
    "2026-12-25",
  );
});

test("CRIT-219: a subordinator or noun opening a bare-weekday statement is not a veto", () => {
  for (const q of [
    "When I got home Friday, I wore my slippers",
    "When we went out Friday, I wore my blue coat",
    "Where we ate Friday, I wore my green dress",
    "Outfit Friday, I wore jeans",
    "Show and tell Friday, I wore my cardigan",
    "Dinner Friday, I wore my green dress",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // A request framed in the weekday clause still points ahead.
  assert.equal(
    requestedDay("Suggest an outfit for Friday, I wore jeans", MON),
    "2026-12-25",
  );
});

test("CRIT-220: the '<day> only' guard uses the clausesOf boundary", () => {
  for (const q of [
    "I wore jeans, but Friday only — what if I wore boots instead?",
    "I wore jeans, but this Friday only — what if I wore boots instead?",
    "I wore jeans, but Friday only (what if I wore boots instead?)",
    "I wore jeans, but Friday only but what if I wore boots instead?",
    "I wore jeans, but for Friday only — what if I wore boots instead?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-18", q);
  }
  assert.equal(
    requestedDay("I wore boots, but for Friday only", MON),
    "2026-12-18",
  );
});

test("CRIT-221: cues ahead of the first-person verb are seen past an earlier third-person verb", () => {
  for (const q of [
    "Interview Friday, the coat she wore is why I need something different from what I wore",
    "Interview Friday, the dress she wore — suggest something like what I wore",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    const t = q.replace(/\bFriday\b/, "this Friday");
    assert.equal(requestedDay(t, MON), "2026-12-25", t);
  }
});
