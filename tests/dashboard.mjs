import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1366, 390, 320]) {
    const p = await b.newPage({
      viewport: { width, height: width === 1366 ? 970 : 844 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const nav = async (name) => {
      if (width < 800) await click("Open navigation");
      await click(name);
    };
    await p.goto("http://127.0.0.1:3017/");
    await click("Enter Cher");
    await nav("Dashboard");
    await p.getByText("Wardrobe insights").waitFor();
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "/tmp/dashboard-" + width + ".png" });
    assert.equal(await p.locator(".metrics strong").first().innerText(), "2");
    assert.equal(await p.locator(".forgotten button").count(), 2);
    assert.equal(
      await p
        .locator(".dash-rank")
        .first()
        .locator(".dash-number")
        .innerText()
        .then((s) => s.split("\n")[0]),
      "2 wears",
    );
    await p.getByLabel("Rank pieces").selectOption("Least worn");
    await p.getByLabel("Filter ranked pieces").selectOption("Tops");
    assert.equal(await p.locator(".dash-rank").count(), 2);
    await p.locator(".dash-rank").first().click();
    await click("Close");
    await p.getByLabel("Reporting period").selectOption("0");
    await p.getByLabel("Rank combinations").selectOption("Least common");
    await click("Full looks");
    assert.equal(await p.locator(".combo-line").count(), 2);
    await p.locator(".week button:enabled").first().click();
    await p.locator(".day-links button").first().waitFor();
    assert.ok(
      await p
        .locator(".scroll")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await p.locator(".combo-line").first().click();
    await p.locator(".rails").waitFor();
    await nav("Today");
    await click("I wore this");
    await nav("Dashboard");
    assert.equal(await p.locator(".metrics strong").first().innerText(), "3");
    assert.equal(await p.locator(".forgotten button").count(), 0);
    assert.equal(
      await p
        .locator(".dash-rank .track i")
        .first()
        .evaluate((el) => el.style.width),
      "67%",
    );
    await nav("Settings");
    await click("Dark mode");
    await click("Close");
    await p.screenshot({ path: "/tmp/dashboard-dark-" + width + ".png" });
    assert.deepEqual(errors, []);
    console.log("Dashboard passed", width);
    await p.close();
  }
} finally {
  await b.close();
}
