import { test } from "node:test";
import assert from "node:assert/strict";
import { requestedDay } from "../lib/client";

// Local-noon timestamp so date() math is timezone-independent.
const MON = new Date(2026, 11, 21, 12); // Monday 2026-12-21

test("CRIT-201: a contrast introducing 'this <day>' opens a planning clause, not a list item", () => {
  assert.equal(
    requestedDay(
      "I wore jeans, but this Friday — what if I wore boots instead?",
      MON,
    ),
    "2026-12-25",
  );
  assert.equal(
    requestedDay(
      "I wore jeans, but this Friday - what if I wore boots instead?",
      MON,
    ),
    "2026-12-25",
  );
  // A contrast AFTER the weekday, or one that contrasts the items themselves,
  // leaves the list factual.
  assert.equal(
    requestedDay(
      "I wore jeans, boots this Friday but what if I wore flats instead?",
      MON,
    ),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("I wore jeans, but boots this Friday", MON),
    "2026-12-18",
  );
});

test("CRIT-202: the bare-weekday arm reads the nearest past clause and honours its anchor", () => {
  // A time anchor in the past clause after the newline keeps the weekday ahead.
  assert.equal(
    requestedDay("Job interview Friday\nLast time I wore my grey suit", MON),
    "2026-12-25",
  );
  assert.equal(
    requestedDay(
      "Dinner Friday\nI wore the red dress to the previous dinner",
      MON,
    ),
    "2026-12-25",
  );
  // The 'this <day>' direct branch sees the same occasion anchor.
  assert.equal(
    requestedDay("Interview this Friday\nI wore my suit to the last one", MON),
    "2026-12-25",
  );
  // An anchored past clause ahead of the weekday describes its own time too,
  // as it already did for "this Friday" (CRIT-141).
  assert.equal(
    requestedDay("I wore jeans last week, interview Friday", MON),
    "2026-12-25",
  );
  // Unanchored past clauses on either side still describe the weekday.
  assert.equal(requestedDay("Friday\nI wore boots", MON), "2026-12-18");
  assert.equal(
    requestedDay("Friday\nI wore boots to the office", MON),
    "2026-12-18",
  );
  assert.equal(
    requestedDay("I wore boots, jacket on Friday", MON),
    "2026-12-18",
  );
  // 'last'/'previous' on an item is still no anchor.
  assert.equal(
    requestedDay(
      "I wore my last clean shirt, jeans and boots this Friday",
      MON,
    ),
    "2026-12-18",
  );
});

test("CRIT-203: a newline bounds the weekday clause, the lead and the modal guard on both sides", () => {
  // A past verb on an earlier line cannot bleed into the 'this <day>' clause.
  for (const [nl, comma] of [
    [
      "I wore jeans\nthis Friday I need an outfit",
      "I wore jeans, this Friday I need an outfit",
    ],
    [
      "I wore jeans last week\ninterview this Friday",
      "I wore jeans last week, interview this Friday",
    ],
    [
      "I wore jeans\nSuggest an outfit for this Friday",
      "I wore jeans, Suggest an outfit for this Friday",
    ],
  ]) {
    assert.equal(requestedDay(nl, MON), "2026-12-25", nl);
    assert.equal(requestedDay(comma, MON), "2026-12-25", comma);
  }
  // A modal on another line does not guard the weekday's own clause.
  for (const [nl, comma] of [
    [
      "I wore boots this Friday\nCan you suggest a matching coat?",
      "I wore boots this Friday, can you suggest a matching coat?",
    ],
    [
      "I should buy new socks\nThis Friday\nI wore boots",
      "I should buy new socks, This Friday, I wore boots",
    ],
  ]) {
    assert.equal(requestedDay(nl, MON), "2026-12-18", nl);
    assert.equal(requestedDay(comma, MON), "2026-12-18", comma);
  }
});
