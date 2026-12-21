import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hypotheticalWear,
  recordStatement,
  requestedDay,
  sentenceStop,
} from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

// Mirrors the Record sentence filter in app/page.tsx.
const recordText = (q: string) =>
  q.split(sentenceStop).map(recordStatement).filter(Boolean).join(". ");

test("CRIT-184: Record items and day come from the factual prefix only", () => {
  const q = "I wore boots Friday, what if I wore flats tomorrow?";
  assert.equal(hypotheticalWear(q), false);
  assert.equal(recordText(q), "I wore boots Friday");
  assert.equal(requestedDay(recordText(q), MON), "2026-12-18");
  assert.doesNotMatch(recordText(q), /flats|tomorrow/i);
  // The only literal "I wore" is hypothetical: no Record statement.
  assert.equal(recordText("I was wearing boots, what if I wore flats?"), "");
  assert.equal(recordText("What if I wore flats?"), "");
  // Courtesy and memory qualifiers are not openers.
  assert.equal(
    recordText("If it helps, I wore boots Friday"),
    "If it helps, I wore boots Friday",
  );
  assert.equal(
    recordText("If I remember correctly, I wore boots Friday"),
    "If I remember correctly, I wore boots Friday",
  );
});

test("CRIT-185/187: an open Record gate never writes a past outfit to a future day", () => {
  // The record day comes from the factual prefix (what log() receives); the
  // raw question keeps its planning reading for the AI reply (CRIT-188).
  for (const q of [
    "I wore boots, what if I wore flats Friday?",
    "I wore boots, what if I wore flats this Friday?",
    "I wore boots, what if I had worn loafers Friday?",
    "I wore boots, suppose I was wearing loafers this Friday?",
  ]) {
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(recordText(q), "I wore boots", q);
    assert.equal(requestedDay(recordText(q), MON), "2026-12-21", q);
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
  // The only literal "I wore" is the musing: the gate stays closed.
  const musing = "I was wearing boots, what if I wore flats Friday?";
  assert.equal(recordText(musing), "");
  assert.equal(requestedDay(musing, MON), "2026-12-25");
  // A verbless "this Friday" after the musing belongs to the musing; the
  // record (built from the factual prefix) never lands on a future day.
  for (const q of [
    "I wore boots, what if I wore flats, this Friday?",
    "I wore boots, suppose I was wearing loafers, this Friday?",
  ]) {
    assert.equal(hypotheticalWear(q), false, q);
    assert.ok(requestedDay(recordText(q), MON) <= "2026-12-21", q);
  }
  // Fully hypothetical past weekday clauses still point ahead.
  for (const q of [
    "Suppose I wore boots this Friday, which dress fits?",
    "This Friday she wore flats, suppose I wore boots?",
    "Suppose she wore boots this Friday, which dress fits?",
    "Suppose she wore boots, Friday?",
  ]) {
    assert.equal(hypotheticalWear(q), true, q);
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
  }
});

test("CRIT-186: the musing rule does not depend on the sentence separator", () => {
  for (const q of [
    "I wore boots Friday, what if I wore flats?",
    "I wore boots Friday. What if I wore flats?",
    "I wore boots Friday? What if I wore flats?",
    "I wore boots Friday! What if I had worn loafers instead?",
  ]) {
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(requestedDay(recordText(q), MON), "2026-12-18", q);
  }
  // Every first-person sentence opened: still a question.
  assert.equal(
    hypotheticalWear("Suppose I wore boots. What if I wore flats?"),
    true,
  );
  // A third-person hypothetical elsewhere never vetoes a record request.
  assert.equal(
    hypotheticalWear("What if she wore flats? I wore boots Friday."),
    false,
  );
});
