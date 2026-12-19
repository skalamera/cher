import { Client } from "pg";
import { createHash, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const db = new Client({ connectionString: process.env.DATABASE_URL });
const base = process.env.APP_URL;
const hash = (s) => createHash("sha256").update(s).digest("hex");
const id = randomUUID(),
  session = randomUUID();
await db.connect();
try {
  const post = (path, body = {}, cookie = session, origin = base) =>
    fetch(base + "/api/" + path, {
      method: "POST",
      headers: {
        origin,
        cookie: "cher=" + cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const get = async () =>
    await (
      await fetch(base + "/api/session", {
        headers: { cookie: "cher=" + session },
      })
    ).json();
  assert.equal((await get()).member, undefined);
  assert.equal((await post("ai")).status, 403);
  await db.query("insert into members(id,identity) values($1,$2)", [
    id,
    "test:" + id,
  ]);
  await db.query("insert into sessions(token,member) values($1,$2)", [
    hash(session),
    id,
  ]);
  assert.equal((await get()).member.id, id);
  assert.equal((await post("ai")).status, 403);
  assert.equal(
    (await post("consent", { consent: true }, session, "https://example.org"))
      .status,
    403,
  );
  assert.equal((await post("login", { kind: "gmail" })).status, 403);
  assert.equal((await post("consent", { consent: true })).status, 200);
  assert.equal((await get()).member.consent, true);
  assert.equal((await post("events", {})).status, 200);
  assert.equal((await post("logout")).status, 200);
  assert.equal((await get()).member, undefined);
  console.log(
    "Session isolation, consent, origin, Gmail and logout checks passed",
  );
} finally {
  await db.query("delete from sessions where member=$1", [id]);
  await db.query("delete from members where id=$1", [id]);
  await db.end();
}
