import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-210/212/216: a request clause's past verb is not a statement (bare weekday)", () => {
  for (const q of [
    "Interview Friday, last week I wore jeans, suggest something like what she wore",
    "Interview Friday, I wore jeans last week, which shoes go with what I wore?",
    "Interview Friday, I wore jeans last week, suggest shoes for what I wore",
    "Interview Friday, I wore jeans last week, what shoes match what I wore?",
    "Interview Friday, last week I wore jeans, tell me what to pair with what I wore",
    "Interview Friday, I wore my navy suit last week, she wore a dress",
    "Friday, last week I wore jeans, suggest a top for the skirt I wore",
    "I wore jeans, but Friday, what about what I wore?",
    "I wore jeans, but Friday, suggest a top for the skirt I wore",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    // Parity with the "this <day>" arm.
    const t = q.replace(/\bFriday\b/, "this Friday");
    assert.equal(requestedDay(t, MON), "2026-12-25", t);
  }
  // Unanchored statements after the weekday still describe it.
  for (const q of [
    "Friday, last week I wore jeans, I wore boots",
    "Friday, instead of the dress she wore last week, I wore jeans",
    "Friday\nShe wore a dress",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});

test("CRIT-211: a '<day> only' restriction survives a later request", () => {
  for (const q of [
    "I wore jeans, but Friday only, what about boots for the weekend?",
    "I wore jeans, but this Friday only, what about boots for the weekend?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});

test("CRIT-213: a contracted future after the contrast is a planning cue", () => {
  for (const q of [
    "I wore jeans, but this Friday it'll be too cold for denim",
    "I wore jeans, but this Friday it’ll be too cold for denim",
    "I wore jeans, but Friday it'll be too cold for denim",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
});

test("CRIT-214: singular 'hour' and 'couple of' durations are not anchors", () => {
  for (const q of [
    "This Friday, I wore boots for the last hour of my shift",
    "Friday\nI wore boots for the last hour",
    "Friday\nI wore boots for the last couple of hours",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});

test("CRIT-215: 'but for <day>' opens the contrast in both arms", () => {
  for (const q of [
    "I wore jeans, but for Friday — what if I wore boots instead?",
    "I wore jeans, but for this Friday — what if I wore boots instead?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  assert.equal(
    requestedDay("I wore boots, but for Friday only", MON),
    "2026-12-18",
  );
});
