import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      console.log(m.text().slice(0, 220));
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.goto("http://127.0.0.1:3017/");
  await click("Enter Clad");
  await click("Open navigation");
  await click("Closet");
  await click("Add pieces");
  await click("Closet Sprint");
  const photos = await p.evaluate(async () => {
    const img = new Image();
    img.src = "/sample.png";
    await img.decode();
    return [0, 3, 6, 7].map((i) => {
      const c = document.createElement("canvas");
      c.width = 620;
      c.height = 860;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#efece7";
      ctx.fillRect(0, 0, 620, 860);
      const size = img.width / 4;
      ctx.drawImage(
        img,
        (2 + (i % 2)) * size,
        Math.floor(i / 2) * size,
        size,
        size,
        0,
        120,
        620,
        620,
      );
      return c.toDataURL().split(",")[1];
    });
  });
  await p.getByLabel("Upload photos").setInputFiles(
    photos.map((x, i) => ({
      name: i + ".png",
      mimeType: "image/png",
      buffer: Buffer.from(x, "base64"),
    })),
  );
  await p.getByText("Approve 4 and save").waitFor();

  for (let i = 0; i < 4; i++) {
    if (i)
      await p
        .locator(".dialog .row button")
        .filter({ hasText: new RegExp("^" + (i + 1)) })
        .first()
        .click();
    await p.waitForFunction(
      () => document.querySelector(".editor canvas")?.width === 620,
    );
    await p.waitForTimeout(180);
    const el = p.locator(".editor canvas");
    await el.screenshot({ path: "/tmp/garment-" + i + ".png" });
    const stats = await el.evaluate((c) => {
      const pixels = c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height).data;
      let count = 0;
      for (let j = 3; j < pixels.length; j += 4) if (pixels[j] > 127) count++;
      return {
        ratio: count / (c.width * c.height),
        corner: pixels[3],
        height: c.clientHeight,
        frame: c.parentElement.clientHeight,
      };
    });
    console.log(i, stats);
    assert.ok(
      stats.height <= stats.frame + 1 &&
        stats.corner === 0 &&
        stats.ratio > 0.03 &&
        stats.ratio < 0.75,
    );
  }
  // Exercise a shadowed floor and an already transparent upload offline.
  const fixtures = await p.locator(".editor canvas").evaluate((c) => {
    const floor = document.createElement("canvas");
    floor.width = c.width;
    floor.height = c.height;
    const ctx = floor.getContext("2d");
    for (let y = 0; y < c.height; y++) {
      const light =
        50 +
        8 * Math.sin(y / 100) +
        2 * Math.sin(y * 2.8) +
        1.5 * Math.cos(y * 0.5);
      ctx.fillStyle = "hsl(32 28% " + (y % 94 === 0 ? 32 : light) + "%)";
      ctx.fillRect(0, y, c.width, 1);
    }
    ctx.shadowColor = "rgba(30,20,10,.65)";
    ctx.shadowOffsetY = 13;
    ctx.shadowBlur = 25;
    ctx.drawImage(c, 0, 0);
    return [floor, c].map((x) => x.toDataURL().split(",")[1]);
  });
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.context().setOffline(true);
  await p
    .getByLabel("Upload photos")
    .setInputFiles(
      fixtures.map((x, i) => ({
        name: i + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(x, "base64"),
      })),
    );
  await p.getByText("Approve 6 and save").waitFor();
  for (const n of [5, 6]) {
    await p
      .locator(".dialog .row button")
      .filter({ hasText: new RegExp("^" + n) })
      .first()
      .click();
    await p.waitForTimeout(300);
    const el = p.locator(".editor canvas");
    await el.screenshot({ path: "/tmp/shoes-" + n + ".png" });
    const [left, right, background] = await el.evaluate((c) => {
      const ctx = c.getContext("2d");
      return [
        ctx.getImageData(210, 440, 1, 1).data[3],
        ctx.getImageData(405, 440, 1, 1).data[3],
        ctx.getImageData(15, 40, 1, 1).data[3],
      ];
    });
    assert.ok(left > 225 && right > 225 && background === 0);
  }
  await click("Restore all");
  await click("Undo brush");
} finally {
  await browser.close();
}
