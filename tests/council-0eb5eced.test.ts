import { test } from "node:test";
import assert from "node:assert/strict";
import { hypotheticalWear, requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-155: a hypothetical opener separated from the past verb still frames a question", () => {
  for (const q of [
    "This Friday, suppose, for the fashion show, I wore boots, which dress fits?",
    "This Friday, suppose I wore boots, which dress fits?",
    "This Friday, say I wore boots, which dress fits?",
    // The opener can also sit ahead of the weekday clause.
    "Suppose this Friday, I wore boots, which dress fits?",
    "Suppose, this Friday, I wore boots, which dress fits?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // Recollection is a statement, not a hypothetical.
  for (const q of [
    "This Friday, if I remember correctly, I wore boots",
    "This Friday, if I remember correctly I wore boots",
    "This Friday, for the fashion show, I wore jeans",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});

test("CRIT-156: the local 'I wore' recording path skips hypotheticals", () => {
  for (const q of [
    "This Friday, suppose I wore boots, which dress fits?",
    "This Friday, say I wore boots, which dress fits?",
    "This Friday, suppose, for the fashion show, I wore boots, which dress fits?",
    "Suppose I wore boots, jacket this Friday?",
    "If I wore jeans, boots this Friday?",
  ]) {
    assert.ok(/\bi wore/i.test(q), q);
    assert.equal(hypotheticalWear(q), true, q);
  }
  for (const q of [
    "If I remember correctly I wore boots",
    "This Friday, if I remember correctly, I wore boots",
    "I wore jeans, boots this Friday",
    "I wore jeans Friday. Say, what goes with it?",
  ]) {
    assert.equal(hypotheticalWear(q), false, q);
  }
});

test("CRIT-157: 'for <det> show this <day>' stays a purpose phrase", () => {
  for (const q of [
    "I wore jeans, boots for the show this Friday",
    "I wore jeans, boots for a show this Friday",
    "I wore jeans, boots for my show this Friday",
    "I wore jeans, for the show this Friday",
    "I wore jeans, boots for the gala this Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
  // The event noun still does not count as the "show" cue.
  assert.equal(
    requestedDay("This Friday, for the fashion show, I wore jeans", MON),
    "2026-12-18",
  );
  // "for this <day>" is still a request frame.
  assert.equal(
    requestedDay("I wore jeans last week, I have a look for this Friday", MON),
    "2026-12-25",
  );
});

test("CRIT-158: the listed branch honours the hypothetical opener", () => {
  for (const q of [
    "Suppose I wore boots, jacket this Friday?",
    "If I wore jeans, boots this Friday?",
    "Say I wore jeans, sneakers this Friday?",
    "Suppose, for the show, I wore boots, jacket this Friday?",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  for (const q of [
    "If I remember correctly I wore jeans, boots this Friday",
    "I wore jeans, boots this Friday",
  ]) {
    assert.equal(requestedDay(q, MON), "2026-12-18", q);
  }
});
