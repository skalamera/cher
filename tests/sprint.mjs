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
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  let calls = 0;
  await p.route("**/api/ai", async (route) => {
    const req = route.request().postDataJSON();
    assert.equal(req.task, "tag");
    assert.equal(req.provider, "Gemini");
    assert.equal(req.images.length, 1);
    calls++;
    await route.fulfill({
      json: {
        name: "Navy Oxford",
        cat: "Tops",
        brand: "Clad",
        color: "Navy",
        type: "Shirt",
        material: "Woven",
        style: "Classic",
        uncertain: false,
      },
    });
  });
  await p.goto("http://127.0.0.1:3017");
  await p.getByRole("button", { name: "Enter Clad" }).click();
  const click = async (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Open navigation");
  await click("Closet");
  await click("Add pieces");
  await click("Closet Sprint");
  await click("Disable Gemini identification");
  await click("Camera");
  await p.getByText(/Camera unavailable/).waitFor({ timeout: 3500 });
  const sample = readFileSync("public/clad.png");
  const load = (n) =>
    p.getByLabel("Upload photos").setInputFiles(
      Array.from({ length: n }, (_, i) => ({
        name: i + ".png",
        mimeType: "image/png",
        buffer: sample,
      })),
    );
  await load(1);
  await p.getByPlaceholder("Item name").fill("Saved draft");
  await click("erase");
  await p.locator("canvas").click({ position: { x: 105, y: 55 } });
  await click("Undo brush");
  await click("Save & exit");
  await p.reload();
  await click("Enter Clad");
  await click("Open navigation");
  await click("Closet");
  await click("Add pieces");
  await click("Resume sprint");
  assert.equal(
    await p.getByPlaceholder("Item name").inputValue(),
    "Saved draft",
  );
  p.once("dialog", (d) => d.accept());
  await click("Discard sprint");
  await click("Enable Gemini identification");
  await p.getByText("Disable Gemini identification").waitFor();
  await load(30);
  await p.getByText("Approve 30 and save").waitFor({ timeout: 30000 });
  assert.equal(calls, 1);
  assert.equal(await p.getByText("Approve 30 and save").isDisabled(), true);
  await p.locator(".sprint-strip button").nth(1).click();
  await click("Skip all identical photos");
  await p.locator(".sprint-strip button").first().click();
  assert.equal(
    await p.getByLabel("brand", { exact: true }).inputValue(),
    "Clad",
  );
  await click("Approve 1 and save");
  await p.getByText("Navy Oxford").first().waitFor();
  await p.reload();
  await click("Enter Clad");
  await click("Open navigation");
  await click("Closet");
  assert.equal(await p.locator(".grid button").count(), 9);
  await click("Add pieces");
  await click("Closet Sprint");
  await load(1);
  await p.getByText(/Possible duplicate/).waitFor();
  await click("Keep both");
  await click("Approve 1 and save");
  await p.locator(".grid button").nth(9).waitFor();
  assert.equal(calls, 1);
  assert.deepEqual(errors, []);
  console.log(
    "Sprint passed: camera denial, brush, resume, 30 photos, Gemini mock, duplicate skip and override.",
  );
} finally {
  await browser.close();
}
