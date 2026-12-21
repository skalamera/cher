import test from "node:test";
import assert from "node:assert/strict";
import { runAI } from "../lib/ai";
test("try-on uses only the selected image model, even on failure", async (t) => {
  const image = "data:image/png;base64," + "A".repeat(120);
  const calls: string[] = [];
  const fail = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, init: RequestInit) => {
      calls.push(String(url));
      if (init.body instanceof FormData) {
        assert.equal(init.body.get("model"), "gpt-image-2.6-sunburst");
        assert.equal(init.body.getAll("image[]").length, 2);
      }
      return new Response("", { status: 429 });
    },
  );
  for (const provider of ["OpenAI", "Gemini"] as const) {
    await assert.rejects(
      runAI({
        provider,
        task: "render",
        images: [image, image],
        context: "{}",
      }),
      /Provider unavailable/,
    );
  }
  assert.equal(fail.mock.callCount(), 2);
  assert.deepEqual(calls, [
    "https://api.openai.com/v1/images/edits",
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-3:generateContent",
  ]);
});
