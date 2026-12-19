import { openDB } from "idb";
import { schema, type Data } from "./model";
import { gzipSync, gunzipSync } from "fflate";
function connect() {
  return openDB("cher", 1, {
    upgrade(d) {
      d.createObjectStore("profiles");
    },
  });
}
let connection: ReturnType<typeof connect> | undefined;
const db = () => (connection ??= connect());
export async function read(user: string) {
  const d = await (await db()).get("profiles", user);
  return d ? schema.parse(d) : null;
}
let queue = Promise.resolve();
export function write(user: string, d: Data) {
  const task = queue.then(async () => {
    await (await db()).put("profiles", d, user);
  });
  queue = task.catch(() => {});
  return task;
}
async function aes(pass: string, salt: Uint8Array<ArrayBuffer>) {
  const raw = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function backup(d: Data, pass: string) {
  if (pass.length < 12)
    throw Error("Use at least 12 characters for your backup passphrase.");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new Uint8Array(
    gzipSync(new TextEncoder().encode(JSON.stringify(schema.parse(d))), {
      level: 1,
    }),
  );
  return new Blob([
    "CHER1",
    salt,
    iv,
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await aes(pass, salt),
      bytes,
    ),
  ]);
}
export async function restore(buf: ArrayBuffer, pass: string) {
  const a = new Uint8Array(buf);
  if (new TextDecoder().decode(a.slice(0, 5)) !== "CHER1")
    throw Error("Choose a Cher backup.");
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: a.slice(21, 33) },
    await aes(pass, a.slice(5, 21)),
    a.slice(33),
  );
  return schema.parse(
    JSON.parse(new TextDecoder().decode(gunzipSync(new Uint8Array(bytes)))),
  );
}
