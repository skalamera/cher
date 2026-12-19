import { Client } from "pg";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
if (!process.env.DATABASE_URL || !process.env.APP_URL)
  throw Error("Configure DATABASE_URL and APP_URL");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query(readFileSync("schema.sql", "utf8"));
  const secret = randomBytes(32).toString("hex");
  await client.query("insert into invites(token) values ($1)", [
    createHash("sha256").update(secret).digest("hex"),
  ]);
  console.log(process.env.APP_URL + "/#invite=" + secret);
} finally {
  await client.end();
}
