import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

type Provider = "Gemini" | "OpenAI";
type Keys = Partial<Record<Provider, string>>;
const cookie = "clad-keys";
const lifetime = 12 * 60 * 60 * 1000;
const sessions = new Map<
  string,
  { owner: string; keys: Keys; timer: NodeJS.Timeout; expires: number }
>();
const change = z.object({
  provider: z.enum(["Gemini", "OpenAI"]),
  key: z
    .string()
    .trim()
    .min(16)
    .max(512)
    .regex(/^[!-~]+$/)
    .nullable(),
});

// Only the opaque handle goes to the browser. Never edit the server's shared keys.
export function providerKeys(req: NextRequest, owner: string) {
  const id = req.cookies.get(cookie)?.value;
  const entry = id ? sessions.get(id) : undefined;
  const current =
    entry?.owner === owner && entry.expires > Date.now() ? entry : undefined;
  const keys: Keys = { ...current?.keys };
  const status = () => ({
    gemini: !!(keys.Gemini || process.env.GEMINI_API_KEY?.trim()),
    openai: !!(keys.OpenAI || process.env.OPENAI_API_KEY?.trim()),
    personalKeys: Object.keys(keys),
  });
  function clear() {
    if (current && id) {
      clearTimeout(current.timer);
      sessions.delete(id);
    }
  }
  function update(input: unknown) {
    const parsed = change.safeParse(input);
    const headers = { "Cache-Control": "no-store" };
    if (!parsed.success)
      return NextResponse.json(
        { error: "Enter a complete API key without spaces." },
        { status: 400, headers },
      );
    const { provider, key } = parsed.data;
    if (key) keys[provider] = key;
    else delete keys[provider];
    clear();
    const handle = Object.keys(keys).length
      ? randomBytes(32).toString("hex")
      : "";
    if (handle) {
      const expires = current?.expires ?? Date.now() + lifetime;
      const timer = setTimeout(
        () => sessions.delete(handle),
        expires - Date.now(),
      );
      timer.unref();
      sessions.set(handle, { owner, keys, timer, expires });
    }
    const result = NextResponse.json(status(), { headers });
    result.cookies.set(cookie, handle, {
      httpOnly: true,
      sameSite: "strict",
      secure: req.headers.get("origin")?.startsWith("https://"),
      path: "/api",
      ...(handle ? {} : { maxAge: 0 }),
    });
    return result;
  }
  return { status, update, clear, keys };
}
