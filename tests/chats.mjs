import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1366, 390, 320]) {
    const mobile = width < 800;
    const p = await browser.newPage({
      viewport: { width, height: 844 },
      hasTouch: mobile,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(3500);
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const click = (name) => button(name).click();
    const sidebar = async () => {
      if (mobile) await click("Open navigation");
    };
    const profile = () =>
      p.evaluate(async () => {
        const db = await new Promise((resolve) => {
          const req = indexedDB.open("cher");
          req.onsuccess = () => resolve(req.result);
        });
        const data = await new Promise((resolve) => {
          const req = db
            .transaction("profiles")
            .objectStore("profiles")
            .get("demo");
          req.onsuccess = () => resolve(req.result);
        });
        db.close();
        return { items: data.items, notes: data.notes, worn: data.worn };
      });
    await p.goto("http://127.0.0.1:3017/");
    await click("Enter Clad");
    const input = p.getByPlaceholder("Ask Cher anything…");
    await input.fill("I prefer navy");
    await input.press("Enter");
    await p.getByText(/I’ll remember/).waitFor();
    await sidebar();
    const before = await profile();
    assert.ok(before.notes.length && before.items.length && before.worn.length);
    await click("Options for I prefer navy");
    await click("Rename");
    const title = p.getByLabel("Chat title", { exact: true });
    await title.fill("   ");
    await click("Save chat title");
    assert.ok(await title.isVisible());
    await title.fill("Navy looks");
    await click("Save chat title");
    await button("Navy looks").waitFor();
    await p.reload();
    await click("Enter Clad");
    await sidebar();
    await click("Navy looks");
    await p.getByText(/I’ll remember/).waitFor();
    await sidebar();
    if (mobile) {
      const { x, y, width: w } = await button("Navy looks").boundingBox();
      const cdp = await p.context().newCDPSession(p);
      for (const [type, offset] of [
        ["touchStart", w - 5],
        ["touchMove", w - 45],
        ["touchMove", 10],
        ["touchEnd", 0],
      ]) {
        await cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: offset ? [{ x: x + offset, y: y + 18 }] : [],
        });
      }
    } else await click("Options for Navy looks");
    p.once("dialog", (d) => d.dismiss());
    await click("Delete");
    assert.ok(await button("Navy looks").isVisible());
    await click("Options for Navy looks");
    p.once("dialog", (d) => d.accept());
    await click("Delete");
    await button("Navy looks").waitFor({ state: "detached" });
    await p.getByRole("heading", { name: "Ask Cher" }).waitFor();
    await click("Settings");
    await click("General");
    p.once("dialog", (d) => d.dismiss());
    await click("Clear all chats");
    assert.equal(await p.locator(".chat-title").count(), 3);
    p.once("dialog", (d) => d.accept());
    await click("Clear all chats");
    await p.getByText("No chats yet").waitFor({ state: "attached" });
    await p.reload();
    await click("Enter Clad");
    await sidebar();
    await p.getByText("No chats yet").waitFor();
    assert.deepEqual(await profile(), before);
    console.log("Chat controls passed", width);
    await p.close();
  }
} finally {
  await browser.close();
}
