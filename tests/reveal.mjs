import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const url = "http://127.0.0.1:3017/";
  const intro = p.getByRole("button", { name: "Skip Clad intro" });
  const enter = p.getByRole("button", { name: "Enter Clad" });
  const playing = () =>
    p.waitForFunction(() => {
      const v = document.querySelector(".logo-reveal video");
      return v && v.muted && v.playsInline && !v.paused && v.currentTime > 0.15;
    });
  await p.goto(url);
  await playing();
  await intro.waitFor({ state: "hidden" });
  await enter.waitFor();
  await p.screenshot({
    path: "/tmp/landing-mobile.png",
    animations: "disabled",
  });
  assert.ok(await p.locator("#clad-content").evaluate((el) => el.inert));
  await enter.click();
  const input = p.getByPlaceholder("Ask Cher anything…");
  await input.fill("Keep this draft");
  const now = Date.now();
  await p.clock.setFixedTime(new Date(now + 14 * 60000));
  await p.mouse.move(10, 10);
  assert.equal(await intro.count(), 0);
  await p.clock.setFixedTime(new Date(now + 30 * 60000));
  await p.mouse.move(20, 20);
  await playing();
  await p.keyboard.press("Escape");
  await intro.waitFor({ state: "hidden" });
  await enter.click();
  assert.equal(await input.inputValue(), "Keep this draft");
  assert.ok(await input.evaluate((el) => document.activeElement === el));
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.context().setOffline(true);
  await p.setViewportSize({ width: 1366, height: 900 });
  await p.reload();
  await playing();
  await intro.click();
  await enter.waitFor();
  await p.screenshot({ path: "/tmp/landing-wide.png", animations: "disabled" });
  await enter.click();
  await input.waitFor();
  const failure = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await failure.route("**/api/session", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await failure.goto(url);
  await failure.getByRole("button", { name: "Enter Clad" }).click();
  await failure.getByText(/Unable to open the local closet/).waitFor();
  const brand = failure.getByRole("img", { name: "Clad" });
  assert.equal(await brand.getAttribute("src"), "/clad-white.png");
  await brand.evaluate((img) => img.decode());
  assert.doesNotMatch(await failure.locator(".auth").innerText(), /Cher/);
  await failure.screenshot({ path: "/tmp/clad-error.png" });
  await failure.close();
  assert.deepEqual(errors, []);
  console.log(
    "Startup, natural end, active use, idle replay, draft and focus, offline playback and skip passed.",
  );
} finally {
  await b.close();
}
