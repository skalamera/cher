import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  count,
  wear,
  date,
  learn,
  combos,
  key,
  schema,
} from "../lib/model";
import { backup, restore } from "../lib/store";
import { renderLook, style } from "../lib/client";
test("wear log handles duplicates, multiple looks, future days and corrections", () => {
  let d = initial(true);
  const n = count(d, "0");
  d = wear(d, date(), ["0", "0", "1"]);
  assert.equal(count(d, "0"), n + 1);
  assert.equal(wear(d, date(), ["1", "0"]), d);
  assert.equal(wear(d, date(1), ["2"]), d);
  d = wear(d, date(), ["0", "3"]);
  assert.equal(count(d, "0"), n + 2);
  const edited = wear(d, date(), ["2"], d.worn[0].id);
  assert.equal(count(edited, "0"), n + 1);
  assert.equal(count(edited, "2"), count(d, "2") + 1);
});
test("learned preferences recalculate and honor deletion", () => {
  let d = wear(wear(initial(true), date(-5), ["0"]), date(-7), ["0"]);
  assert.ok(d.notes.some((n) => n.source === "Pattern:0"));
  assert.ok(!learn({ ...d, worn: [] }).notes.length);
  assert.ok(!learn({ ...d, ignored: ["Pattern:0"] }).notes.length);
});
test("sample combinations are unique and contain real IDs", () => {
  const d = initial(true);
  const items = combos(d.items);
  assert.equal(new Set(items.map(key)).size, 3);
  assert.ok(
    items.every((a) => a.every((id) => d.items.find((i) => i.id === id))),
  );
});
test("restore validates before accepting a backup", async () => {
  const d = initial(true),
    pass = "an example phrase";
  const buf = await (await backup(d, pass)).arrayBuffer();
  assert.deepEqual(await restore(buf, pass), d);
  await assert.rejects(restore(buf, "incorrect"));
  new Uint8Array(buf)[50] ^= 7;
  await assert.rejects(restore(buf, pass));
  assert.throws(() => schema.parse({ ...d, refs: ["https://example.com"] }));
});
test("reject phantom AI items and incomplete references", async () => {
  const d = initial(true);
  const r = await style(
    d,
    "shirt",
    date(),
    async () => ({ looks: [["x"], ["1"], ["0", "0"]] }),
    { weather: "", events: [] },
    [],
  );
  assert.deepEqual(r.looks, [["1"]]);
  await assert.rejects(
    renderLook(d, ["1"], async () => {}),
    /front photo/,
  );
});
test("try-on retries one mismatch with feedback and retains extra reference details", async () => {
  const d = initial(true);
  d.refs = ["face"];
  d.items[0].pics.push("detail");
  const tasks: string[] = [];
  const result = await renderLook(
    d,
    ["0"],
    async (task, ctx, images) => {
      tasks.push(task);
      if (task === "render") {
        assert.deepEqual(images, ["face", "0", "detail"]);
        if (tasks.length === 3)
          assert.equal((ctx as { fix: string }).fix, "logo");
        return { image: "try-on" };
      }
      return { pass: tasks.length === 4, fix: "logo" };
    },
    async (x) => x,
  );
  assert.equal(result, "try-on");
  assert.deepEqual(tasks, ["render", "judge", "render", "judge"]);
});
test("two mismatches keep the second preview and its review note through restore", async () => {
  const d = initial(true);
  d.refs = ["face"];
  const longNote = "Visible details. ".repeat(16) + "The hat is missing.";
  let renders = 0;
  const image = "data:image/png;base64,AAAA";
  const result = await renderLook(
    d,
    ["0"],
    async (task) => {
      if (task === "render")
        return { image: ++renders === 1 ? "first" : image };
      return {
        pass: false,
        fix: renders === 1 ? "Logo" : longNote,
      };
    },
    async (x) => x,
  );
  assert.equal(renders, 2);
  assert.deepEqual(result, { image, warning: longNote });
  assert.deepEqual(
    schema.parse({ ...d, refs: [], previews: { look: result, legacy: image } })
      .previews,
    { look: result, legacy: image },
  );
});
