import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay, wornLookupDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-129: a weekday leading its sentence still reads the past verb that follows", () => {
  assert.equal(requestedDay("On Friday, I wore my jeans", MON), "2026-12-18");
  assert.equal(requestedDay("Friday, I wore my jeans", MON), "2026-12-18");
  // A modal elsewhere in the same sentence still vetoes the past reading.
  assert.equal(
    requestedDay("On Friday, can I wear the jeans I wore Monday?", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay(
      "For Friday, what should I wear given I wore jeans Monday?",
      MON,
    ),
    "2026-12-25",
  );
  // Sentence boundaries still isolate a separate question.
  assert.equal(
    requestedDay("What did I wear Friday? Can you check?", MON),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("I wore jeans Friday, can you log it?", MON),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("Can I wear Friday what I wore last Tuesday?", MON),
    "2026-12-25",
  );
});

test("CRIT-128: list commas before the weekday keep 'I wore' in scope", () => {
  assert.equal(
    requestedDay("I wore jeans, boots and a sweater on Friday", MON),
    "2026-12-18",
  );
  assert.equal(requestedDay("I wore jeans, on Friday", MON), "2026-12-18");
  // The comma-clause modal veto is unchanged.
  assert.equal(
    requestedDay(
      "I wore jeans, boots and a sweater; can I wear them Friday?",
      MON,
    ),
    "2026-12-25",
  );
});

test("CRIT-127: an unpunctuated prefix does not make the weekday parse quadratic", () => {
  // 2000 pasted lines (~64k chars) with no clause delimiter before the question.
  const list = Array.from(
    { length: 2000 },
    (_, i) => `item ${i} wool crew neck sweater x`,
  ).join("\n");
  const q = list + ". What did I wear Friday?";
  assert.equal(requestedDay(q, MON), "2026-12-18");
  // Fastest of three batches so a busy machine cannot trip the bound.
  let ms = Infinity;
  for (let b = 0; b < 3; b++) {
    const t0 = performance.now();
    for (let i = 0; i < 5; i++) {
      requestedDay(q, MON);
      wornLookupDay(q, MON);
    }
    ms = Math.min(ms, performance.now() - t0);
  }
  // Both send() parses, five times over: linear scans finish in well under a
  // frame; the quadratic rescan took seconds for this input.
  assert.ok(ms < 250, `10 parses of a 64k-char input took ${ms.toFixed(1)} ms`);
});
