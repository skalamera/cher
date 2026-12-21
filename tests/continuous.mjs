import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-fake-device-for-media-stream"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    permissions: ["camera"],
  });
  p.setDefaultTimeout(12000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const open = async () => {
    await click("Enter Clad");
    await click("Open navigation");
    await click("Closet");
    await click("Add pieces");
  };
  await p.route("**/api/ai", (route) => route.abort());
  await p.goto("http://127.0.0.1:3017/");
  await open();
  await click("Add a piece");
  assert.equal(
    await p.getByLabel("Upload photos").evaluate((el) => el.multiple),
    false,
  );
  await click("Camera");
  await p.waitForFunction(
    () => document.querySelector(".cam video")?.videoWidth,
  );
  await click("Capture");
  await p.getByPlaceholder("Item name").fill("Single photo");
  assert.equal(await p.locator(".cam video").count(), 0);
  await click("Save piece");
  await p.getByText("Single photo").first().waitFor();
  await click("Add pieces");
  await click("Closet Sprint");
  await click("Camera");
  await p.waitForFunction(
    () => document.querySelector(".cam video")?.videoWidth,
  );
  await click("Capture");
  await p.getByText(/of 1 processed/).waitFor();
  await click("Capture");
  await p.getByText(/of 2 processed/).waitFor();
  assert.equal(await p.locator(".editor").count(), 0);
  await click("Finish capture");
  await p.getByText("Approve 2 and save").waitFor();
  await click("Save & exit");
  await p.reload();
  await open();
  await click("Add a piece");
  await p.getByLabel("Upload photos").setInputFiles("public/clad.png");
  await p.getByPlaceholder("Item name").fill("Single upload");
  await click("Save piece");
  await p.getByText("Single upload").first().waitFor();
  await click("Add pieces");
  // Hold queued processing so we can exit while files are still pending.
  await p.route("**/mask.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "self.onmessage=()=>{}",
    }),
  );
  await click("Resume sprint");
  await click("Camera");
  await p.waitForFunction(
    () => document.querySelector(".cam video")?.videoWidth,
  );
  await click("Capture");
  await p.getByText(/of 3 processed/).waitFor();
  await click("Finish capture");
  await click("Save & exit");
  await p.unroute("**/mask.js");
  await p.reload();
  await open();
  await click("Resume sprint");
  await p.getByText(/3 of 3 processed/).waitFor();
  console.log(
    "Continuous camera and local resume passed with simulated camera",
  );
} finally {
  await browser.close();
}
