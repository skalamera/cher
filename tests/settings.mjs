import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const url = "http://127.0.0.1:3017/";
  const other = await b.newContext();
  const session = async (ctx) =>
    (await ctx.request.get(url + "api/session")).json();
  for (const width of [1366, 390, 320]) {
    const p = await b.newPage({
      viewport: { width, height: 844 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(3500);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const mobile = width < 681;
    const open = async () => {
      if (mobile) await click("Open navigation");
      await click("Settings");
    };
    const back = async () => {
      if (mobile) await click("Back to settings");
    };
    await p.goto(url);
    await click("Enter Clad");
    await open();
    const shot = async (page) => {
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({ path: "/tmp/settings-" + page + width + ".png" });
      const overflow = await p
        .locator(".settings-scroll:visible,.settings-index:visible")
        .evaluateAll((list) =>
          list.map((el) => el.scrollWidth - el.clientWidth),
        );
      assert.ok(
        overflow.every((n) => n <= 1),
        page + " " + width + " overflow " + overflow,
      );
    };
    await shot("index");
    await click("Profile");
    await p.getByLabel("First name").fill("Taylor");
    await p.getByLabel("Gender", { exact: true }).fill("Nonbinary");
    await p.getByLabel("Age", { exact: true }).fill("32");
    await p.getByRole("heading", { name: "Body photos" }).waitFor();
    await shot("profile");
    await back();
    for (const name of ["Connectors", "Memory", "General", "Models"]) {
      await p
        .locator(".settings-index")
        .getByRole("button", { name, exact: true })
        .click();
      await p.getByRole("heading", { name, exact: true }).waitFor();
      await shot(name);
      if (name !== "Models") await back();
    }
    const fake = "temporary-test-key-no-network-12345";
    await click("Add OpenAI key");
    await p.getByLabel("OpenAI API key", { exact: true }).fill(fake);
    await click("Save key");
    await p.getByText("Session key", { exact: true }).waitFor();
    const own = await session(p);
    assert.deepEqual(own.personalKeys, ["OpenAI"]);
    assert.ok(!JSON.stringify(own).includes(fake));
    assert.deepEqual((await session(other)).personalKeys, []);
    await p.reload();
    await click("Enter Clad");
    await open();
    await click("Profile");
    assert.equal(
      await p.getByLabel("Gender", { exact: true }).inputValue(),
      "Nonbinary",
    );
    assert.equal(await p.getByLabel("Age", { exact: true }).inputValue(), "32");
    await back();
    await click("Models");
    await click("Manage OpenAI key");
    await click("Remove key");
    await p.getByRole("button", { name: "Add OpenAI key" }).waitFor();
    assert.deepEqual((await session(p)).personalKeys, []);
    await click("Close");
    await p.close();
    console.log("Settings passed", width);
  }
} finally {
  await b.close();
}
