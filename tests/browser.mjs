import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const [width, height] of [
    [1366, 900],
    [390, 844],
    [320, 690],
  ]) {
    const page = await b.newPage({
      reducedMotion: "reduce",
      viewport: { width, height },
      acceptDownloads: true,
    });
    page.setDefaultTimeout(4500);
    page.on("pageerror", (e) => console.log("page error", e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log("console", m.text());
    });
    await page.goto("http://127.0.0.1:3017/");
    await page.getByRole("button", { name: "Enter Clad" }).click();
    await page.waitForTimeout(800);
    const shot = async (name) =>
      page.screenshot({ path: "/tmp/clad-" + name + width + ".png" });
    await shot("home");
    const click = async (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const nav = async (n) => {
      if (width < 800 && !(await page.locator("aside").isVisible()))
        await click("Open navigation");
      await click(n);
    };
    const ask = page.getByPlaceholder("Ask Cher anything…");
    await nav("Ask Cher");
    await page.getByRole("heading", { name: "Ask Cher" }).waitFor();
    await page.getByText("Your personal digital stylist").waitFor();
    await shot("ask");
    await ask.fill("hi");
    await ask.press("Enter");
    await page.getByText(/Hi, Olivia! I’m Cher/).waitFor();
    assert.equal(await page.getByText("Log outfit").count(), 0);
    await ask.fill("Hello, Cher!");
    await ask.press("Enter");
    await page.getByText(/Hi, Olivia! Want to start/).waitFor();
    await ask.fill("what's my name");
    await ask.press("Enter");
    await page.getByText("Your name is Olivia.").waitFor();
    assert.equal(await page.getByText(/Local suggestion/).count(), 0);
    await ask.fill("I prefer navy");
    await ask.press("Enter");
    await page.getByText(/I’ll remember/).waitFor();
    await nav("Settings");
    await click("Memory");
    assert.equal(
      await page.locator(".dialog input").first().inputValue(),
      "I prefer navy",
    );
    await click("Close");
    await nav("Today");
    await click("I wore this");
    await nav("Calendar");
    await page.getByText("Worn", { exact: true }).waitFor();
    await nav("Today");
    await click("Edit look");
    await click("Next Tops");
    await shot("studio");
    await click("Use this look");
    await page.getByText("Oxford shirt", { exact: true }).first().waitFor();
    await nav("Closet");
    await shot("closet");
    await click("Add pieces");
    await click("Add a piece");
    await page.getByLabel("Upload photos").setInputFiles("public/clad.png");
    await page.getByPlaceholder("Item name").fill("Test item");
    await click("Save piece");
    await page.getByText("Test item", { exact: false }).first().waitFor();

    await page.reload();
    await page.getByRole("button", { name: "Enter Clad" }).click();
    await nav("Closet");
    await page.getByText("Test item", { exact: false }).first().waitFor();
    await nav("Settings");
    await click("General");
    await page.getByPlaceholder(/Passphrase/).fill("test typed words");
    const download = page.waitForEvent("download");
    await click("Export");
    const file = await (await download).path();
    page.on("dialog", (d) => d.accept());
    await page.getByPlaceholder(/Passphrase/).fill("test typed words");
    await page.locator('input[accept=".clad,.cher"]').setInputFiles(file);
    await page.waitForEvent("load");
    await page.getByRole("button", { name: "Enter Clad" }).click();
    await page.getByText("Worn today").waitFor();
    await page.context().setOffline(true);
    await page.reload();
    await page.getByRole("button", { name: "Enter Clad" }).click();
    await page.getByText("Worn today").waitFor();
    console.log("Passed", width);
    await page.close();
  }
} finally {
  await b.close();
}
