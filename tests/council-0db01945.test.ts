import { test } from "node:test";
import assert from "node:assert/strict";
import { hypotheticalWear, requestedDay, sentenceStop } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

// Mirrors the Record outfit sentence filter in app/page.tsx.
const statements = (q: string) =>
  q
    .split(sentenceStop)
    .filter((sentence) => /\bi wore\b/i.test(sentence))
    .join(". ");

test("CRIT-174: a decimal size keeps the item and date in the record sentence", () => {
  const q = "I wore size 8.5 boots yesterday.";
  const text = statements(q) || q;
  assert.equal(text, "I wore size 8.5 boots yesterday");
  assert.equal(requestedDay(text, MON), "2026-12-20");
  assert.ok(text.toLowerCase().split(/\W+/).includes("boots"));
  // Ordinary sentence breaks still split.
  assert.equal(
    statements("what if she wore flats tomorrow? I wore boots Friday."),
    " I wore boots Friday",
  );
});

test("CRIT-175: an anchored comparison clause does not mask the direct statement", () => {
  assert.equal(
    requestedDay(
      "This Friday, instead of the sneakers I was wearing last week, I wore boots.",
      MON,
    ),
    "2026-12-18",
  );
});

test("CRIT-176: hypothetical first-person past forms keep this Friday ahead", () => {
  for (const form of [
    "I was wearing",
    "I have worn",
    "I've worn",
    "I had worn",
    "I'd worn",
  ]) {
    const q = `She wore flats, this Friday, suppose ${form} boots, which dress fits?`;
    assert.equal(requestedDay(q, MON), "2026-12-25", q);
    assert.equal(hypotheticalWear(q), true, q);
  }
  const bare = "She wore flats, suppose I was wearing boots, Friday?";
  assert.equal(requestedDay(bare, MON), "2026-12-25");
  assert.equal(hypotheticalWear(bare), true);
});

test("CRIT-176/CRIT-179: every first-person clause is considered, and an unopened statement wins", () => {
  // CRIT-179 (session c52b79cc) narrowed the CRIT-176 rule: a sentence is
  // hypothetical only when EVERY first-person past clause is opened. An
  // unopened "I was wearing boots" ahead of the musing is a statement, so
  // this input is no longer hypothetical. Its bare "Friday" belongs to the
  // opened musing, so the planning day of the raw question points ahead
  // (CRIT-188 contract; CRIT-191/193 extended it to the bare-weekday branch).
  const q = "I was wearing boots, what if I wore flats, Friday?";
  assert.equal(hypotheticalWear(q), false);
  assert.equal(requestedDay(q, MON), "2026-12-25");
  // Openers still reach every later first-person clause.
  const all = "Suppose I was wearing boots, what if I wore flats, Friday?";
  assert.equal(hypotheticalWear(all), true);
  assert.equal(requestedDay(all, MON), "2026-12-25");
});

test("CRIT-173 guard: a later third-person comparison does not override the statement", () => {
  assert.equal(
    requestedDay(
      "This Friday, I was wearing boots, nicer than what she wore",
      MON,
    ),
    "2026-12-18",
  );
});

test("CRIT-176: unchanged behaviour for plain statements", () => {
  assert.equal(
    hypotheticalWear("what if she wore flats tomorrow? I wore boots Friday."),
    false,
  );
  const memory = "If I remember correctly I was wearing boots, Friday";
  assert.equal(requestedDay(memory, MON), "2026-12-18");
  assert.equal(hypotheticalWear(memory), false);
  assert.equal(
    requestedDay("This Friday, I've worn boots, what a day", MON),
    "2026-12-18",
  );
});

test("CRIT-176: malformed contractions no longer count as first-person past", () => {
  assert.equal(
    requestedDay("This Friday, I'v worn boots, what a day", MON),
    "2026-12-25",
  );
});
