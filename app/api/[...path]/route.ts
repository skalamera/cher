import { providerKeys } from "../../../lib/session-keys";
import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { jwtVerify, createRemoteJWKSet } from "jose";
import {
  RefusedImage,
  geminiChatError,
  requestSchema,
  runAI,
} from "../../../lib/ai";
export const maxDuration = 300;
const e = process.env,
  base = e.APP_URL,
  db = new Pool({ connectionString: e.DATABASE_URL, max: 4 });
const hash = (s = "") => createHash("sha256").update(s).digest("hex"),
  token = () => randomBytes(32).toString("hex");
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
const google = createRemoteJWKSet(
    new URL("https://www.googleapis.com/oauth2/v3/certs"),
  ),
  apple = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));
const scope = {
  calendar: "https://www.googleapis.com/auth/calendar.events.readonly",
  gmail: "https://www.googleapis.com/auth/gmail.readonly",
};
type Job = Parameters<typeof runAI>[0];
async function tryOn(
  job: Job,
  credentials: ReturnType<typeof providerKeys>,
  record?: (provider: Job["provider"]) => Promise<unknown>,
) {
  const other = job.provider === "Gemini" ? "OpenAI" : "Gemini";
  const available = credentials.status();
  const canSwitch =
    job.fallback && (other === "Gemini" ? available.gemini : available.openai);
  const useBackup = job.fallback === "continue";
  if (useBackup && !canSwitch)
    return json({ error: "The backup provider is no longer available." }, 503);
  const provider = useBackup ? other : job.provider;
  await record?.(provider);
  try {
    const result = await runAI(
      { ...job, provider },
      credentials.keys[provider],
    );
    return json({ ...result, provider });
  } catch (error) {
    if (error instanceof RefusedImage)
      return json(
        { error: "The provider declined this try-on. Try different photos." },
        422,
      );
    if (!useBackup && canSwitch) return json({ retryWith: other });
    return json(
      {
        error: useBackup
          ? "Neither provider could finish this try-on. Please try again later."
          : provider +
            " couldn’t finish this try-on. Check model access and quota.",
      },
      502,
    );
  }
}

async function route(req: NextRequest) {
  const path = req.nextUrl.pathname.slice(5),
    session = hash(req.cookies.get("cher")?.value);
  const deny = () =>
    json(
      {
        error: "Access unavailable. Check Google sign-in and account settings.",
      },
      403,
    );
  let tagCookie = "clad-sprint";
  const identifiesItems = () => req.cookies.get(tagCookie)?.value !== "off";
  function allowTag(consent: unknown, available: boolean) {
    if (typeof consent !== "boolean" || (consent && !available)) return deny();
    const response = json({ tagEnabled: consent });
    response.cookies.set(tagCookie, consent ? "" : "off", {
      httpOnly: true,
      secure: !!base,
      sameSite: "strict",
      path: "/api",
      maxAge: consent ? 0 : 31536000,
    });
    return response;
  }
  const demo =
    !base &&
    !e.DATABASE_URL &&
    ["127.0.0.1:3017", "localhost:3017"].includes(
      req.headers.get("host") || "",
    );
  if (!base || !e.DATABASE_URL) {
    if (!demo) return path === "session" ? json({ demo: false }) : deny();
    const credentials = providerKeys(req, "local");
    const { gemini, openai, personalKeys } = credentials.status();
    const tagEnabled = identifiesItems();
    const chatEnabled = gemini && req.cookies.get("clad-chat")?.value !== "off";
    const approved = req.cookies.get("clad-try-on")?.value ?? "Gemini";
    const tryOnProvider =
      approved === "Gemini" && gemini
        ? "Gemini"
        : approved === "OpenAI" && openai
          ? "OpenAI"
          : null;
    if (path === "session")
      return json({
        demo,
        gemini,
        openai,
        personalKeys,
        chatEnabled,
        tagEnabled,
        tryOnProvider,
      });
    if (
      req.method !== "POST" ||
      req.headers.get("origin") !== "http://" + req.headers.get("host") ||
      req.headers.get("content-type") !== "application/json"
    )
      return deny();
    if (path === "sprint-consent")
      return allowTag((await req.json()).consent, gemini);
    if (path === "keys") return credentials.update(await req.json());
    if (path === "consent" || path === "try-on-consent") {
      const { consent, provider } = await req.json();
      const photos = path === "try-on-consent";
      if (typeof consent !== "boolean") return deny();
      if (
        consent &&
        !(photos
          ? provider === "Gemini"
            ? gemini
            : provider === "OpenAI" && openai
          : gemini)
      )
        return deny();
      const response = json(
        photos
          ? { tryOnProvider: consent ? provider : null }
          : { chatEnabled: consent },
      );
      response.cookies.set(
        photos ? "clad-try-on" : "clad-chat",
        consent ? (photos ? provider : "yes") : "off",
        {
          httpOnly: true,
          sameSite: "strict",
          path: "/api",
          maxAge: 31536000,
        },
      );
      return response;
    }
    if (path !== "ai") return deny();
    const job = requestSchema.safeParse(await req.json());
    if (!job.success) return deny();
    const { task, provider, images } = job.data;
    if (task === "tag") {
      if (
        !tagEnabled ||
        !gemini ||
        provider !== "Gemini" ||
        images.length !== 1
      )
        return deny();
    } else if (task === "style") {
      if (!chatEnabled || provider !== "Gemini" || images.length) return deny();
    } else if (task === "recolor") {
      if (provider !== tryOnProvider || images.length !== 1) return deny();
    } else if (
      (task !== "render" && task !== "judge") ||
      provider !== tryOnProvider ||
      images.length < (task === "render" ? 2 : 3)
    )
      return deny();
    if (task === "render" || task === "judge")
      return tryOn(job.data, credentials);
    try {
      return json(await runAI(job.data, credentials.keys[provider]));
    } catch (error) {
      if (task === "tag")
        return json({ error: "Couldn’t identify this piece." }, 502);
      if (task === "style") return json({ error: geminiChatError(error) }, 502);
      return deny();
    }
  }
  const callback = base + "/api/callback";
  const providers = [
    ...(e.GOOGLE_ID && e.GOOGLE_SECRET ? ["Google"] : []),
    ...(e.APPLE_ID && e.APPLE_SECRET && base.startsWith("https:")
      ? ["Apple"]
      : []),
  ];
  const signInError = (code: string) =>
    NextResponse.redirect(base + "/?signin=" + code, 303);
  const member = (
    await db.query(
      "select m.id,m.consent from members m join sessions s on s.member=m.id where s.token=$1 and enabled and s.expires>now()",
      [session],
    )
  ).rows[0];
  if (member) tagCookie = "clad-sprint-" + member.id;
  const tagEnabled = identifiesItems();
  const credentials = providerKeys(req, session);
  if (path === "session")
    return json({
      member,
      providers,
      tagEnabled,
      ...(member ? credentials.status() : {}),
      gmail: e.ENABLE_GMAIL === "true",
    });
  if (path === "callback") {
    const args =
      req.method === "POST" ? await req.formData() : req.nextUrl.searchParams;
    const state = String(args.get("state"));
    if (!state || state !== req.cookies.get("flow")?.value)
      return signInError("expired");
    const flow = (
      await db.query(
        "delete from flows where token=$1 and expires>now() returning *",
        [hash(state)],
      )
    ).rows[0];
    if (!flow) return signInError("expired");
    const a = flow.provider === "apple",
      client_id = (a ? e.APPLE_ID : e.GOOGLE_ID)!,
      client_secret = (a ? e.APPLE_SECRET : e.GOOGLE_SECRET)!;
    if (args.get("error") || !args.get("code")) return signInError("cancelled");
    const result = await fetch(
      a
        ? "https://appleid.apple.com/auth/token"
        : "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        body: new URLSearchParams({
          client_id,
          client_secret,
          code: String(args.get("code")),
          grant_type: "authorization_code",
          redirect_uri: callback,
        }),
        cache: "no-store",
      },
    );
    if (!result.ok) return signInError("provider");
    const data = await result.json();
    if (flow.member) {
      if (member?.id !== flow.member || !data.access_token)
        return signInError("expired");
      const res = NextResponse.redirect(
        base + "/?connected=" + flow.provider,
        303,
      );
      res.cookies.set(flow.provider, data.access_token, {
        httpOnly: true,
        sameSite: "lax",
        secure: base.startsWith("https:"),
        maxAge: Math.min(3600, data.expires_in),
        path: "/api",
      });
      return res;
    }
    const { payload } = await jwtVerify(data.id_token, a ? apple : google, {
      issuer: a
        ? "https://appleid.apple.com"
        : ["https://accounts.google.com", "accounts.google.com"],
      audience: client_id,
    });
    if (!payload.sub || payload.nonce !== hash(state))
      return signInError("expired");
    const identity = flow.provider + ":" + payload.sub;
    let id = (
      await db.query("select id from members where identity=$1 and enabled", [
        identity,
      ])
    ).rows[0]?.id;
    if (!id)
      id = (
        await db.query(
          "insert into members(id,identity,consent) values($1,$2,true) on conflict(identity) do update set identity=excluded.identity returning id",
          [randomUUID(), identity],
        )
      ).rows[0]?.id;
    if (!id) return signInError("account");
    const sid = token();
    await db.query("insert into sessions(token,member) values($1,$2)", [
      hash(sid),
      id,
    ]);
    const res = NextResponse.redirect(base + "/", 303);
    for (const k of ["calendar", "gmail"])
      res.cookies.set(k, "", { maxAge: 0, path: "/api" });
    res.cookies.set("cher", sid, {
      httpOnly: true,
      secure: base.startsWith("https:"),
      sameSite: "lax",
      maxAge: 2592000,
      path: "/",
    });
    return res;
  }
  if (req.method !== "POST" || req.headers.get("origin") !== base)
    return deny();
  const body = await req.json();
  if (path === "login") {
    const kind = body.kind;
    if (!["google", "apple", "calendar", "gmail"].includes(kind)) return deny();
    const connect = kind === "calendar" || kind === "gmail",
      a = kind === "apple";
    if (connect && (!member || (kind === "gmail" && e.ENABLE_GMAIL !== "true")))
      return deny();
    const state = token(),
      client_id = a ? e.APPLE_ID : e.GOOGLE_ID;
    if (!client_id || !providers.includes(a ? "Apple" : "Google"))
      return deny();
    await db.query(
      "insert into flows(token,provider,member) values($1,$2,$3)",
      [hash(state), kind, connect ? member.id : null],
    );
    const params = new URLSearchParams({
      client_id,
      redirect_uri: callback,
      response_type: "code",
      state,
      nonce: hash(state),
      scope: connect ? scope[kind as keyof typeof scope] : "openid email",
      response_mode: a ? "form_post" : "query",
    });
    const res = json({
      url:
        (a
          ? "https://appleid.apple.com/auth/authorize?"
          : "https://accounts.google.com/o/oauth2/v2/auth?") + params,
    });
    res.cookies.set("flow", state, {
      httpOnly: true,
      secure: base.startsWith("https:"),
      sameSite: a ? "none" : "lax",
      path: "/api",
      maxAge: 600,
    });
    return res;
  }
  if (!member) return deny();
  if (path === "sprint-consent")
    return allowTag(
      body.consent,
      member.consent && credentials.status().gemini,
    );
  if (path === "keys") return credentials.update(body);
  if (path === "logout" || path === "disconnect") {
    const res = json({ ok: true });
    if (path === "logout") {
      await db.query("delete from sessions where token=$1", [session]);
      credentials.clear();
      res.cookies.delete("cher");
    }
    for (const k of ["calendar", "gmail"])
      res.cookies.set(k, "", { maxAge: 0, path: "/api" });
    return res;
  }
  if (path === "consent") {
    await db.query("update members set consent=$1 where id=$2", [
      body.consent === true,
      member.id,
    ]);
    return json({ ok: true });
  }
  if (path === "events") {
    const cal = req.cookies.get("calendar")?.value,
      gmail = req.cookies.get("gmail")?.value;
    if (!cal) return json({ connected: false, mail: !!gmail, events: [] });
    const get = async (url: string, t: string) => {
      const r = await fetch(url, {
        headers: { Authorization: "Bearer " + t },
        cache: "no-store",
      });
      if (!r.ok) throw Error();
      return r.json();
    };
    const q = new URLSearchParams({
      singleEvents: "true",
      timeMin: new Date(body.start).toISOString(),
      timeMax: new Date(body.end).toISOString(),
      fields: "items(summary,description,start)",
      maxResults: "40",
    });
    const raw = await get(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events?" + q,
      cal,
    );
    const events = [];
    for (const ev of raw.items) {
      const title = String(ev.summary || "").slice(0, 100),
        desc = String(ev.description || "");
      const dress =
        /black tie|white tie|semi.formal|business casual|business formal|cocktail attire|smart casual|casual attire|formal attire|dress code.{0,45}/i;
      let hint = (title + " " + desc).match(dress)?.[0];
      if (
        !hint &&
        gmail &&
        e.ENABLE_GMAIL === "true" &&
        /wedding|reception|gala|conference|dinner|banquet|party|reservation/i.test(
          title,
        )
      ) {
        const safe = title.replace(/[^a-z0-9 ]/gi, " ").trim();
        if (safe.length >= 5)
          try {
            const url =
              "https://gmail.googleapis.com/gmail/v1/users/me/messages";
            const list = await get(
              url +
                "?maxResults=2&q=" +
                encodeURIComponent(
                  'newer_than:1y "' +
                    safe +
                    '" {attire "dress code" formal "black tie"}',
                ),
              gmail,
            );
            for (const m of list.messages || []) {
              const msg = await get(
                url + "/" + m.id + "?format=full&fields=snippet",
                gmail,
              );
              hint = msg.snippet?.match(dress)?.[0];
              if (hint) break;
            }
          } catch {}
      }
      events.push({ title, hint: hint || "", time: ev.start?.dateTime });
    }
    return json({ connected: true, mail: !!gmail, events });
  }
  if (path === "ai" && member.consent) {
    const job = requestSchema.parse(body);
    if (
      job.task === "tag" &&
      (!tagEnabled ||
        !credentials.status().gemini ||
        job.provider !== "Gemini" ||
        job.images.length !== 1)
    )
      return deny();
    const record = (provider: Job["provider"]) =>
      db.query(
        "insert into usage(day,provider,task) values(current_date,$1,$2) on conflict(day,provider,task) do update set calls=usage.calls+1",
        [provider, job.task],
      );
    if (job.task === "render" || job.task === "judge")
      return tryOn(job, credentials, record);
    await record(job.provider);
    return json(await runAI(job, credentials.keys[job.provider]));
  }
  return deny();
}
async function handler(req: NextRequest) {
  try {
    return await route(req);
  } catch {
    return json(
      { error: "Connection failed. Check setup or reconnect and try again." },
      502,
    );
  }
}
export { handler as GET, handler as POST };
