import assert from "node:assert/strict";
import { test } from "node:test";
import { insights } from "../lib/insights";
import { initial } from "../lib/model";
const { items } = initial(true);
const today = "2026-03-10";
const entries = [
  ["2026-03-10", "0", "1", "2", "2"],
  ["2026-03-10", "0", "1", "4"],
  ["2026-03-09", "2", "1", "0"],
  ["2026-03-08", "3"],
  ["2026-03-04", "5", "6"],
  ["2026-03-03", "5", "7"],
  ["2026-03-11", "7"],
  ["2026-03-09", "deleted"],
].map(([day, ...ids], n) => ({ id: String(n), day, ids }));
test("counts distinct days, outfits and actual wears within an inclusive local date range", () => {
  const r = insights(items, entries, today, 7);
  assert.equal(r.outfits, 5);
  assert.equal(r.dates.size, 4);
  assert.equal(r.wears, 12);
  assert.equal(r.longest, 3);
  assert.equal(r.weekdays[1], 2);
  assert.equal(r.rows[7].last, "2026-03-03");
  assert.equal(r.rows[7].count, 0);
  assert.equal(r.unique, 7);
  assert.equal(r.rows[2].count, 2);
  assert.equal(
    r.categories.reduce((n, c) => n + c.wears, 0),
    12,
  );
});
test("pairs survive swaps and order changes while full outfits stay distinct", () => {
  const r = insights(items, entries, today, 7);
  assert.equal(r.repeats, 1);
  assert.equal(r.looks.length, 4);
  assert.deepEqual(r.pairs.map((p) => p.count).sort(), [1, 1, 1, 2, 2, 3]);
  assert.equal(r.rows[0].partners.size, 3);
  assert.equal(r.rows[0].looks.size, 2);
});
test("all-time and corrected logs recalculate without suggestions", () => {
  const r = insights(items, entries, today, 0);
  assert.equal(r.outfits, 6);
  assert.equal(r.unique, 8);
  const edited = insights(items, entries.slice(1), today, 0);
  assert.equal(edited.repeats, 0);
  assert.equal(edited.rows[2].last, "2026-03-09");
  assert.equal(insights(items, [], today, 30).unique, 0);
  assert.equal(insights([], entries, today, 30).outfits, 0);
});
