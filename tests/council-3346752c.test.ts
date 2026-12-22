import { test } from "node:test";
import assert from "node:assert/strict";
import { hypotheticalWear, recordStatement, requestedDay } from "../lib/client";

// Local-noon timestamps so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21
const FRI = new Date(2026, 11, 25, 12); // Friday 2026-12-25

test("CRIT-251/256: the cut scan stays linear in the clause count", () => {
  // Fastest of three runs so a busy machine cannot trip the bound.
  const time = (q: string) => {
    let best = Infinity;
    for (let i = 0; i < 3; i++) {
      const t = performance.now();
      recordStatement(q, MON);
      best = Math.min(best, performance.now() - t);
    }
    return best;
  };
  const build = (k: number) =>
    "I wore jeans" + ", which were comfy".repeat(k) + ", on Friday";
  for (const q of [build(8000), "what about" + ", what about".repeat(8000)])
    assert.ok(time(q) < 250, `${q.length} chars took too long`);
  assert.equal(recordStatement(build(3), MON), build(3));
});

test("CRIT-252: a dated wear is cut before a request even when a comparison names another day", () => {
  const q =
    "I wore jeans today, what about boots, like the pair I wore yesterday";
  assert.equal(hypotheticalWear(q), false);
  assert.equal(recordStatement(q, MON), "I wore jeans today");
  assert.equal(requestedDay(recordStatement(q, MON), MON), "2026-12-21");
  const undated = "I wore jeans, what about boots, like the pair I wore yesterday";
  assert.equal(recordStatement(undated, MON), "I wore jeans");
});

test("CRIT-253: wanting to add an item is a request, not a report", () => {
  const q = "I wore jeans, I want to add boots for tomorrow";
  assert.equal(hypotheticalWear(q), false);
  assert.equal(recordStatement(q, MON), "I wore jeans");
  assert.equal(requestedDay(recordStatement(q, MON), MON), "2026-12-21");
});

test("CRIT-254: a wear asserted after a past modal stays in the record", () => {
  for (const q of [
    "I wore jeans, but Friday, I could only find sandals so I wore those",
    "I wore jeans, but Friday, I could only find sandals, so I wore those",
  ]) {
    assert.equal(hypotheticalWear(q), false, q);
    assert.equal(recordStatement(q, MON), q, q);
  }
  // A relative reference inside a future plan is still cut.
  const plan = "I wore jeans, but Friday, I'll wear the boots I wore yesterday";
  assert.equal(recordStatement(plan, MON), "I wore jeans");
});

test("CRIT-255/258: the record day guard follows the injected clock, and a map index is ignored", () => {
  const q = "I wore jeans, which were comfy, on Friday";
  // On a Friday the day is today: nothing is lost by the cut.
  assert.equal(recordStatement(q, FRI), "I wore jeans");
  assert.equal(recordStatement(q, MON), q);
  // app/page.tsx passes the array index as the second argument.
  assert.deepEqual([q].map(recordStatement), [recordStatement(q)]);
});

test("CRIT-257: a trailing plan does not move the guard date of the wear", () => {
  for (const tail of [
    "what about tomorrow?",
    "what should I wear?",
    "can you suggest shoes?",
    "suggest something for 2026-12-25",
  ]) {
    const q = `I wore jeans, which were comfy, on Friday, ${tail}`;
    assert.equal(
      recordStatement(q, MON),
      "I wore jeans, which were comfy, on Friday",
      q,
    );
    assert.equal(requestedDay(recordStatement(q, MON), MON), "2026-12-18", q);
  }
  const q = "I wore jeans, let me think, on Friday, what will I wear Saturday?";
  assert.equal(recordStatement(q, MON), "I wore jeans, let me think, on Friday");
});
