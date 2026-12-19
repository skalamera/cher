import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
    permissions: [],
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:3017");
  await p.getByRole("button", { name: "Enter Cher" }).click();
  const click = async (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Open navigation");
  await click("Closet");
  await click("Add pieces");
  await click("Camera");
  await p.getByText(/Camera unavailable/).waitFor({ timeout: 3500 });
  const sample = readFileSync("public/cher.png");
  const load = (n) =>
    p.getByLabel("Upload photos").setInputFiles(
      Array.from({ length: n }, (_, i) => ({
        name: i + ".png",
        mimeType: "image/png",
        buffer: sample,
      })),
    );
  await load(1);
  await p.getByPlaceholder("Item name").fill("Discard me");
  p.once("dialog", (d) => d.accept());
  await click("Close");
  assert.equal(await p.getByText("Discard me").count(), 0);
  await click("Add pieces");
  await load(30);
  await p.getByText("Approve 30 and save").waitFor();
  await click("erase");
  await p.locator("canvas").click({ position: { x: 105, y: 55 } });
  await click("Undo brush");
  await click("Approve 30 and save");
  await p.getByText("Other item", { exact: false }).first().waitFor();
  await p.reload();
  await p.getByRole("button", { name: "Enter Cher" }).click();
  await click("Open navigation");
  await click("Closet");
  assert.equal(await p.locator(".grid button").count(), 38);
  assert.deepEqual(errors, []);
  console.log(
    "Camera denial, cancellation, 30 test images, brush, undo and 38 retained pieces passed",
  );
} finally {
  await browser.close();
}
