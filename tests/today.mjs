import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(6000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.route("https://geocoding-api.open-meteo.com/**", (route) =>
    route.fulfill({ json: { results: [{ latitude: 42, longitude: -71 }] } }),
  );
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: { current: { temperature_2m: 29.2, weather_code: 73, is_day: 1 } },
    }),
  );
  await page.goto(process.env.CLAD_URL || "http://127.0.0.1:3017");
  await click("Enter Clad");
  await click("Another look");
  await page.locator(".portrait-try-on").waitFor();
  assert.equal(await page.locator(".hero .flat, .portrait img").count(), 0);
  assert.equal(
    await page.getByRole("button", { name: "Try on", exact: true }).count(),
    1,
  );
  assert.ok(await page.locator(".details .pieces button").count());
  await page.locator(".weather").click();
  await page.getByLabel("Weather city").fill("Boston");
  await page.getByRole("button", { name: /29°F, Snow/ }).waitFor();
  await click("Close");
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator(".portrait button.primary").waitFor();
    assert.equal(
      await page
        .locator(".weather")
        .evaluate(
          (el) =>
            el.scrollWidth > el.clientWidth || el.innerText.includes("Boston"),
        ),
      false,
    );
    assert.equal(
      await page
        .locator(".portrait")
        .evaluate((el) => el.scrollWidth > el.clientWidth),
      false,
    );
  }
  console.log(
    "Alternative preview and mocked snow header passed at 320, 390 and 1366px.",
  );
} finally {
  await browser.close();
}
