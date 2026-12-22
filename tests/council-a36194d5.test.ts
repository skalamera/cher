import { test } from "node:test";
import assert from "node:assert/strict";
import { hypotheticalWear, recordStatement, requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-242/248: a purpose ahead of the imperative still frames a request", () => {
  for (const q of [
    "For work suggest an outfit for Friday, like the dress she wore",
    "For work suggest an outfit for Friday, I wore jeans",
    "For dinner recommend a dress for Friday, I wore jeans",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  const q = "I wore jeans, for work suggest an outfit for Friday";
  assert.equal(recordStatement(q), "I wore jeans", q);
  assert.equal(requestedDay(recordStatement(q), MON), "2026-12-21", q);
});

test("CRIT-243: a past reference inside a future outfit does not keep the plan in the record", () => {
  const q = "I wore jeans, but Friday, I'll wear the boots I wore yesterday";
  assert.equal(recordStatement(q), "I wore jeans", q);
  assert.equal(requestedDay(recordStatement(q), MON), "2026-12-21", q);
  // A past wear ahead of the contraction still stays.
  const kept = "I wore jeans, but Friday, I wore boots I'll never wear again";
  assert.equal(recordStatement(kept), kept);
});

test("CRIT-244: a declarative 'which I paired' clause stays in the record", () => {
  for (const q of [
    "I wore jeans, which I paired with boots",
    "I wore jeans, which we matched with boots",
  ]) {
    assert.equal(recordStatement(q), q, q);
  }
});

test("CRIT-245/250: a request or modal after a contrasted weekday is cut with the weekday", () => {
  for (const q of [
    "I wore jeans, but Friday, I need shoes",
    "I wore jeans, but Friday, I need an outfit",
    "I wore jeans, but Friday, what about boots?",
    "I wore jeans, but this Friday, I need an outfit",
    "I wore jeans, but Friday it will be too cold",
    "I wore jeans, but on Friday, it will rain",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(recordStatement(q), "I wore jeans", q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-21", q);
  }
});

test("CRIT-246: an interjection or relative clause ahead of the wear's own day is not a cut", () => {
  for (const q of [
    "I wore jeans, which were comfy, on Friday",
    "I wore my red dress, which I want to wear again, to the party on Friday",
    "I wore jeans, which I loved, Friday",
    "I wore jeans, let me think, on Friday",
    "I wore jeans, what a mess, on Friday",
    "I wore jeans, tell you what, on Friday",
    "I wore jeans, any ideas why, on Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
    assert.equal(recordStatement(q, MON), q, q);
    assert.equal(requestedDay(recordStatement(q, MON), MON), "2026-12-18", q);
  }
  // A later real request is still cut, and the day kept.
  const q = "I wore jeans, which were comfy, on Friday, what about Saturday?";
  assert.equal(
    recordStatement(q, MON),
    "I wore jeans, which were comfy, on Friday",
  );
  assert.equal(requestedDay(recordStatement(q, MON), MON), "2026-12-18");
});

test("CRIT-247: 'I want to say / need to mention' report a day rather than ask", () => {
  for (const q of [
    "I wore jeans, I want to say Friday",
    "I wore jeans, I need to mention Friday was cold",
    "I wore jeans, I want to say it was Friday",
    "I wore my boots, I want to say on Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
    assert.equal(recordStatement(q), q, q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-18", q);
  }
});

test("CRIT-249: weekday modifiers and a leading 'but' still frame a request", () => {
  for (const q of [
    "I wore jeans, this Friday I need an outfit",
    "I wore jeans, for this Friday pick a dress",
    "I wore jeans, on this Friday I need an outfit",
    "I wore jeans, next Friday I need an outfit",
    "I wore jeans, but what about Friday?",
    "I wore jeans, but I need an outfit for Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(recordStatement(q), "I wore jeans", q);
    assert.equal(requestedDay(recordStatement(q), MON), "2026-12-21", q);
  }
});
