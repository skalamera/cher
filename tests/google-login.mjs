// Run with node --env-file=.env.signin.local --import tsx tests/google-login.mjs
import { NextRequest } from "next/server.js";
import { Client } from "pg";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:3018";
const dbURL = new URL(process.env.DATABASE_URL);
assert.equal(dbURL.searchParams.get("host"), "/tmp");
assert.equal(dbURL.pathname, "/clad");
const db = new Client({ connectionString: dbURL.href });
await db.connect();
const schema = "clad_test_" + randomBytes(6).toString("hex");
await db.query("CREATE SCHEMA " + schema);
try {
  await db.query("SET search_path TO " + schema);
  await db.query(readFileSync("schema.sql", "utf8"));
  dbURL.searchParams.set("options", "-c search_path=" + schema);
  Object.assign(process.env, {
    APP_URL: base,
    DATABASE_URL: dbURL.href,
    GOOGLE_ID: "test-client",
    GOOGLE_SECRET: "test-secret",
  });
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  let nonce,
    subject = "test-one";
  global.fetch = async (url, init) => {
    if (String(url) === "https://www.googleapis.com/oauth2/v3/certs")
      return Response.json({ keys: [{ ...jwk, kid: "test" }] });
    assert.equal(String(url), "https://oauth2.googleapis.com/token");
    assert.equal(init.body.get("redirect_uri"), base + "/api/callback");
    const id_token = await new SignJWT({ nonce })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setSubject(subject)
      .setAudience("test-client")
      .setIssuer("https://accounts.google.com")
      .setExpirationTime("5m")
      .sign(privateKey);
    return Response.json({ id_token });
  };
  const { GET, POST } = await import("../app/api/[...path]/route.ts");
  const invite = randomBytes(32).toString("hex");
  await db.query("INSERT INTO invites(token) VALUES ($1)", [
    createHash("sha256").update(invite).digest("hex"),
  ]);
  async function login() {
    const response = await POST(
      new NextRequest(base + "/api/login", {
        method: "POST",
        headers: { origin: base, "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "google" }),
      }),
    );
    assert.equal(response.status, 200);
    const url = new URL((await response.json()).url);
    assert.equal(url.origin, "https://accounts.google.com");
    assert.equal(url.searchParams.get("scope"), "openid email");
    assert.equal(url.searchParams.get("redirect_uri"), base + "/api/callback");
    const state = url.searchParams.get("state");
    nonce = url.searchParams.get("nonce");
    const callback = () =>
      GET(
        new NextRequest(base + "/api/callback?code=stub&state=" + state, {
          headers: { cookie: "flow=" + response.cookies.get("flow").value },
        }),
      );
    const res = await callback();
    assert.equal(
      (await callback()).headers.get("location"),
      base + "/?signin=expired",
    );
    return res;
  }
  const first = await login();
  assert.equal(first.headers.get("location"), base + "/");
  const current = async (sid) =>
    (
      await GET(
        new NextRequest(base + "/api/session", {
          headers: { cookie: "cher=" + sid },
        }),
      )
    ).json();
  const sid = first.cookies.get("cher").value;
  const user = await current(sid);
  assert.ok(user.member.id);
  const next = await login();
  assert.equal(
    (await current(next.cookies.get("cher").value)).member.id,
    user.member.id,
  );
  subject = "test-two";
  const second = await login();
  assert.notEqual(
    (await current(second.cookies.get("cher").value)).member.id,
    user.member.id,
  );
  await POST(
    new NextRequest(base + "/api/logout", {
      method: "POST",
      headers: { origin: base, cookie: "cher=" + sid },
      body: "{}",
    }),
  );
  assert.equal((await current(sid)).member, undefined);
  console.log(
    "Local PostgreSQL with mocked Google: sign-in, account creation without invites, replay prevention, returning account, sign-out passed.",
  );
} finally {
  await db.query("DROP SCHEMA " + schema + " CASCADE");
  await db.end();
}
