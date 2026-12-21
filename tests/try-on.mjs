import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(4000);
  const url = "http://127.0.0.1:3017";
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const settings = async () => {
    await click("Open navigation");
    await click("Settings");
    await click("Models");
  };
  await page.goto(url);
  await click("Enter Clad");
  await settings();
  const provider = page.getByLabel("Try-on provider");
  const session = async () =>
    await (await page.request.get(url + "/api/session")).json();
  const available = await session();
  if (!available.gemini)
    throw Error(
      "This integration test needs a Gemini key configured. Image output is mocked.",
    );
  const image =
    "data:image/png;base64," +
    readFileSync("public/clad.png").toString("base64");
  const denied = async (provider) =>
    assert.equal(
      (
        await page.request.post(url + "/api/ai", {
          headers: { origin: url },
          data: {
            task: "render",
            provider,
            images: [image, image],
            context: "{}",
          },
        })
      ).status(),
      403,
    );
  await denied("Gemini");
  await provider.selectOption("OpenAI");
  if (!available.openai) await page.getByText(/Add your OpenAI key/).waitFor();
  await provider.selectOption("Gemini");
  await click("Enable Gemini try-on");
  await page.getByLabel("Upload photos").setInputFiles("public/clad.png");
  await page.locator("img.bodyref").waitFor();
  await click("Done");
  await denied("OpenAI");
  const tasks = [];
  const note =
    "The selected shoes have brown leather uppers with contrasting laces and a light sole. The preview shows a darker pair with a thick black sole. The white stitching along the sides is missing in the preview, and the heel has a different shape from the selected shoes.";
  assert.ok(note.length > 240);
  let checks = 0;
  await page.route("**/api/ai", async (route) => {
    const data = route.request().postDataJSON();
    tasks.push([data.provider, data.task, data.images.length]);
    await route.fulfill({
      json:
        data.task === "render"
          ? { image }
          : ++checks <= 2
            ? { pass: false, fix: note }
            : { pass: true, fix: "" },
    });
  });
  await click("Edit look");
  await click("Dress me");
  await page.getByAltText("Preview", { exact: true }).waitFor();
  const warning = page.getByText(note, { exact: true });
  await warning.waitFor();
  for (const width of [1054, 320, 390]) {
    await page.setViewportSize({ width, height: 981 });
    assert.ok(
      await warning.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth + 1 &&
          el.scrollHeight <= el.clientHeight + 1 &&
          el.getBoundingClientRect().right <= innerWidth,
      ),
    );
  }
  const pair = [
    ["Gemini", "render", 5],
    ["Gemini", "judge", 6],
  ];
  assert.deepEqual(tasks, [...pair, ...pair]);
  await click("Use this look");
  await page.getByAltText("Your generated try-on").waitFor();
  await warning.waitFor();
  await click("Edit look");
  await click("Try again");
  await warning.waitFor({ state: "hidden" });
  await page.getByAltText("Preview", { exact: true }).waitFor();
  assert.deepEqual(tasks, [...pair, ...pair, ...pair]);
  await click("Use this look");
  await page.getByAltText("Your generated try-on").waitFor();
  assert.equal(await warning.count(), 0);
  tasks.length = 0;
  console.log(
    "Dress me kept a twice-flagged preview. A passing retry cleared the note.",
  );
  await settings();
  await click("Disable Gemini try-on");
  await page.getByText("Enable Gemini try-on").waitFor();
  await denied("Gemini");
  await click("Close");
  await page.getByAltText("Your generated try-on").waitFor({ state: "hidden" });
  if (available.openai) {
    await settings();
    await provider.selectOption("OpenAI");
    await click("Enable OpenAI try-on");
    await page.getByText("Disable OpenAI try-on").waitFor();
    await denied("Gemini");
    await click("Close");
    await click("Try on");
    await page.getByAltText("Your generated try-on").waitFor();
    assert.deepEqual(tasks, [
      ["OpenAI", "render", 5],
      ["OpenAI", "judge", 6],
    ]);
    console.log("OpenAI selection and separate image cache passed.");
  }
  console.log(
    "Mobile provider choice, photo consent, sample references, mocked preview and revocation passed.",
  );
} finally {
  await browser.close();
}
