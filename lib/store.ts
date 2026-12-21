import { empty, type Draft } from "./sprint";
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
const sprintRange = (user: string) =>
  IDBKeyRange.bound([user, "sprint"], [user, "sprint", []]);
export async function readSprint(user: string): Promise<Draft> {
  await queue;
  const records = await (await db()).getAll("profiles", sprintRange(user));
  const draft: Draft = { batch: [], jobs: [] };
  for (const row of records.sort((a, b) => a.order - b.order)) {
    if (row.review) draft.batch.push(row.review);
    else draft.jobs.push(row.job);
  }
  return draft;
}
// Store each photo separately. A completed cutout replaces its queued file atomically.
export function saveSprint(
  user: string,
  previous: Draft,
  next: Draft,
  replace = false,
) {
  const task = queue.then(async () => {
    const tx = (await db()).transaction("profiles", "readwrite");
    const key = (id: string) => [user, "sprint", id];
    if (next === empty) await tx.store.delete(sprintRange(user));
    else {
      const writes = [];
      if (replace) writes.push(tx.store.delete(sprintRange(user)));
      const retained = new Set([
        ...next.batch.map((r) => r.item.id),
        ...next.jobs.map((j) => j.id),
      ]);
      for (const id of [
        ...previous.batch.map((r) => r.item.id),
        ...previous.jobs.map((j) => j.id),
      ])
        if (!retained.has(id)) writes.push(tx.store.delete(key(id)));
      next.batch.forEach((review, order) => {
        if (review !== previous.batch[order])
          writes.push(tx.store.put({ review, order }, key(review.item.id)));
      });
      next.jobs.forEach((job, i) => {
        if (!previous.jobs.includes(job))
          writes.push(
            tx.store.put({ job, order: next.batch.length + i }, key(job.id)),
          );
      });
      await Promise.all([...writes, tx.done]);
    }
    await tx.done;
  });
  queue = task.catch(() => {});
  return task;
}
export function write(user: string, d: Data, clearDraft = false) {
  const task = queue.then(async () => {
    const tx = (await db()).transaction("profiles", "readwrite");
    await Promise.all([
      tx.store.put(d, user),
      ...(clearDraft ? [tx.store.delete(sprintRange(user))] : []),
      tx.done,
    ]);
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
    throw Error("Choose a Clad or legacy Cher backup.");
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: a.slice(21, 33) },
    await aes(pass, a.slice(5, 21)),
    a.slice(33),
  );
  return schema.parse(
    JSON.parse(new TextDecoder().decode(gunzipSync(new Uint8Array(bytes)))),
  );
}
