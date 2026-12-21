import { useState, useEffect, useRef, useMemo } from "react";
import { cats, uid, type Item } from "../lib/model";
import {
  Camera,
  Upload,
  X,
  Undo2,
  Shirt,
  Layers,
  ChevronRight,
} from "lucide-react";
export async function canvas(src: Blob | string, max = 2200) {
  const pic = new Image(),
    url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    pic.src = url;
    await pic.decode();
    const c = document.createElement("canvas"),
      r = Math.min(1, max / Math.max(pic.width, pic.height));
    c.width = Math.max(1, Math.round(pic.width * r));
    c.height = Math.max(1, Math.round(pic.height * r));
    c.getContext("2d")!.drawImage(pic, 0, 0, c.width, c.height);
    return c;
  } finally {
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
  }
}
export async function small(src: string) {
  // Demo pieces occupy the right two columns of the four-by-four sample sheet.
  if (/^[0-7]$/.test(src)) {
    const sheet = await canvas("/sample.png");
    const tile = document.createElement("canvas");
    const size = sheet.width / 4;
    tile.width = tile.height = Math.round(size);
    tile
      .getContext("2d")!
      .drawImage(
        sheet,
        (2 + (Number(src) % 2)) * size,
        Math.floor(Number(src) / 2) * size,
        size,
        size,
        0,
        0,
        tile.width,
        tile.height,
      );
    return tile.toDataURL("image/webp", 0.97);
  }
  return (await canvas(src, 1024)).toDataURL("image/webp", 0.91);
}
import { readSprint, saveSprint } from "../lib/store";
import {
  empty,
  fields,
  matches,
  type Review,
  type Draft,
  type Tag,
} from "../lib/sprint";
type Cutout = { mask?: ArrayBuffer; issues: string[] };
async function processPhoto(
  file: File,
  infer: (pixels: ArrayBuffer) => Promise<Cutout>,
) {
  const c = await canvas(file),
    ctx = c.getContext("2d")!;
  const thumbnail = document.createElement("canvas");
  thumbnail.width = thumbnail.height = 320;
  const smallCtx = thumbnail.getContext("2d")!;
  smallCtx.drawImage(c, 0, 0, 320, 320);
  const pixels = smallCtx.getImageData(0, 0, 320, 320).data;
  let transparent = 0,
    light = 0,
    sharp = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 16) transparent++;
    light += pixels[i + 1];
    if (i >= 1280) sharp += Math.abs(pixels[i + 1] - pixels[i - 1279]);
  }
  const area = 320 * 320;
  const cutout = transparent > area * 0.005;
  const raw = c.toDataURL(cutout ? "image/png" : "image/jpeg", 0.97);
  const issues: string[] = [];
  if (Math.min(c.width, c.height) < 500) issues.push("Low resolution");
  if (!cutout) {
    if (light / area < 65) issues.push("Low light");
    if (sharp / area < 1.3) issues.push("Check focus");
    const result = await infer(pixels.buffer);
    issues.push(...result.issues);
    if (result.mask) {
      smallCtx.putImageData(
        new ImageData(new Uint8ClampedArray(result.mask), 320, 320),
        0,
        0,
      );
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(thumbnail, 0, 0, c.width, c.height);
      ctx.restore();
    }
  }
  return {
    item: {
      id: uid(),
      name: "",
      cat: "Other",
      detail: "",
      pics: [c.toDataURL("image/webp", 0.97)],
    },
    raw,
    issues,
  } as Review;
}

export function CameraInput({
  take,
  body = false,
  multiple = false,
  onLive,
}: {
  take: (f: File[]) => void;
  body?: boolean;
  multiple?: boolean;
  onLive?: (value: boolean) => void;
}) {
  const [live, setLive] = useState(false),
    [encoding, setEncoding] = useState(false),
    [time, setTime] = useState(0),
    [error, setError] = useState(""),
    v = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    onLive?.(live);
    if (!live) return;
    let stop = false,
      s: MediaStream;
    navigator.mediaDevices
      ?.getUserMedia({
        video: {
          facingMode: body ? "user" : "environment",
          width: { ideal: 2560 },
          height: { ideal: 2560 },
        },
      })
      .then((stream) => {
        s = stream;
        if (stop) s.getTracks().forEach((t) => t.stop());
        else if (v.current) v.current.srcObject = s;
      })
      .catch(() => {
        setLive(false);
        setError("Camera unavailable. Upload a photo instead.");
      });
    return () => {
      stop = true;
      s?.getTracks().forEach((t) => t.stop());
    };
  }, [live, body]);
  function snap() {
    const video = v.current;
    if (!video?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    c.getContext("2d")!.drawImage(video, 0, 0);
    setEncoding(true);
    c.toBlob(
      (b) => {
        setEncoding(false);
        if (b) take([new File([b], "capture.jpg", { type: b.type })]);
        else setError("Camera capture failed. Try again.");
      },
      "image/jpeg",
      0.97,
    );
    if (!multiple) setLive(false);
  }
  useEffect(() => {
    if (time) {
      const t = setTimeout(() => {
        if (time === 1) snap();
        setTime(time - 1);
      }, 1000);
      return () => clearTimeout(t);
    }
  }, [time]);
  return (
    <>
      <div className="row">
        <button
          disabled={encoding}
          onClick={() => {
            if (!navigator.mediaDevices)
              return setError("Camera requires HTTPS. Use upload instead.");
            setLive(!live);
            setTime(0);
          }}
        >
          <Camera />
          {live ? (multiple ? "Finish capture" : "Close camera") : "Camera"}
        </button>
        <label className="btn">
          <Upload />
          Upload
          <input
            aria-label="Upload photos"
            className="sr"
            type="file"
            multiple={multiple}
            accept="image/*"
            onChange={(e) => {
              take(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error}
      {live && (
        <>
          <div className="cam">
            <video autoPlay muted playsInline ref={v} />
            <div className={body ? "person" : ""}>{time || ""}</div>
          </div>
          <div className="row">
            <button disabled={!!time || encoding} onClick={snap}>
              Capture
            </button>
            <button onClick={() => setTime(time ? 0 : 5)}>
              {time ? "Cancel timer" : "5s timer"}
            </button>
          </div>
        </>
      )}
    </>
  );
}
async function fingerprint(pic: string) {
  const img = await canvas(/^[0-7]$/.test(pic) ? await small(pic) : pic, 160);
  const mini = document.createElement("canvas");
  mini.width = mini.height = 16;
  const ctx = mini.getContext("2d")!;
  // Normalize the framing so a closer shot can match an earlier photo.
  const data = img
    .getContext("2d")!
    .getImageData(0, 0, img.width, img.height).data;
  let l = img.width,
    t = img.height,
    r = -1,
    b = -1;
  for (let i = 3; i < data.length; i += 4)
    if (data[i] > 100) {
      const x = (i >> 2) % img.width,
        y = Math.floor((i >> 2) / img.width);
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
  if (r < 0) return "";
  const w = r - l + 1,
    h = b - t + 1,
    scale = 16 / Math.max(w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    img,
    l,
    t,
    w,
    h,
    (16 - w * scale) / 2,
    (16 - h * scale) / 2,
    w * scale,
    h * scale,
  );
  return String.fromCharCode(...ctx.getImageData(0, 0, 16, 16).data);
}
export function Sprint({
  user,
  closet,
  available,
  enable,
  busy,
  lockClose,
  close,
  done,
  tag,
}: {
  user: string;
  closet: Item[];
  available: boolean;
  enable: (on: boolean) => Promise<void>;
  busy: boolean;
  lockClose: (locked: boolean) => void;
  close: () => void;
  done: (items: Item[], clearSprint: boolean) => void;
  tag?: (pic: string) => Promise<Tag>;
}) {
  const [draft, setDraft] = useState<Draft>(empty),
    current = useRef(empty),
    [single, setSingle] = useState(false),
    [phase, setPhase] = useState<"loading" | "resume" | "choose" | "active">(
      "loading",
    ),
    [library, setLibrary] = useState<Item[]>([]),
    [live, setLive] = useState(false),
    [writing, setWriting] = useState(false),
    [storageError, setStorageError] = useState(false),
    [err, setError] = useState(""),
    [selected, select] = useState(""),
    [brush, setBrush] = useState("restore"),
    [bg, setBg] = useState("check"),
    [zoom, setZoom] = useState(1),
    [size, setSize] = useState(14);
  const { batch, jobs } = draft,
    pending = jobs.length,
    job = jobs[0];
  const duplicates = useMemo(() => matches(batch, library), [batch, library]);
  const needs = batch.map(
    (row, i) => !!duplicates[i] || (!row.checked && !!row.issues.length),
  );
  const flagged = needs.filter(Boolean).length;
  const index =
    live || pending
      ? -1
      : single
        ? 0
        : selected
          ? batch.findIndex((a) => a.item.id === selected)
          : needs.findIndex(Boolean);
  const duplicate = duplicates[index];
  const c = useRef<HTMLCanvasElement>(null),
    raw = useRef<HTMLCanvasElement | null>(null),
    undo = useRef<string[]>([]),
    active = useRef(false),
    checkpoint = useRef<HTMLCanvasElement | null>(null),
    pointers = useRef(new Map<number, { x: number; y: number }>()),
    pinch = useRef<{
      distance: number;
      zoom: number;
      u: number;
      v: number;
    } | null>(null),
    r = batch[index];
  const persist = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    lockClose(writing || storageError);
    return () => lockClose(false);
  }, [writing, storageError, lockClose]);
  function change(next: Draft) {
    const previous = current.current;
    current.current = next;
    setDraft(next);
    if (single) return;
    setWriting(true);
    const task = saveSprint(user, previous, next);
    persist.current = task;
    task
      .catch(() => setStorageError(true))
      .finally(() => {
        if (persist.current === task) setWriting(false);
      });
  }
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await readSprint(user);
      const known = [];
      for (const item of closet) {
        if (cancelled) return;
        known.push(
          item.fingerprint
            ? item
            : {
                ...item,
                fingerprint: await fingerprint(item.pics[0]).catch(() => ""),
              },
        );
      }
      if (cancelled) return;
      setLibrary(known);
      current.current = saved;
      setDraft(saved);
      setPhase(saved.batch.length || saved.jobs.length ? "resume" : "choose");
    })().catch(() =>
      setError(
        "Couldn’t open your Sprint. Check browser storage and reopen Add pieces.",
      ),
    );
    return () => {
      cancelled = true;
    };
  }, [user]);
  const worker = useRef<Worker | null>(null);
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
      worker.current?.terminate();
      worker.current = null;
    };
  }, []);
  function infer(pixels: ArrayBuffer): Promise<Cutout> {
    return new Promise((resolve) => {
      const fallback = () => {
        worker.current?.terminate();
        worker.current = null;
        resolve({
          issues: ["Automatic cutout unavailable. Original kept for review."],
        });
      };
      if (closed.current) return fallback();
      try {
        const w = (worker.current ??= new Worker("/mask.js", {
          type: "module",
        }));
        w.onmessage = (e) => resolve(e.data);
        w.onerror = fallback;
        w.postMessage(pixels, [pixels]);
      } catch {
        fallback();
      }
    });
  }
  function add(files: File[], mode = "new") {
    if (!files.length || closed.current) return;
    setError("");
    if (
      single &&
      mode === "new" &&
      (current.current.jobs.length || current.current.batch.length)
    )
      return;
    if (mode === "new") {
      select("");
      setView(0);
    }
    change({
      ...current.current,
      jobs: [
        ...current.current.jobs,
        ...(single ? files.slice(0, 1) : files).map((file) => ({
          id: uid(),
          file,
          mode,
          target: mode === "new" ? undefined : r?.item.id,
        })),
      ],
    });
  }
  useEffect(() => {
    if (!job || phase !== "active" || storageError) return;
    let stopped = false;
    const cancelled = () =>
      stopped || closed.current || current.current.jobs[0] !== job;
    (async () => {
      try {
        await persist.current;
      } catch {
        return;
      }
      if (cancelled()) return;
      const digest = await crypto.subtle.digest(
        "SHA-256",
        await job.file.arrayBuffer(),
      );
      const sourceHash = btoa(String.fromCharCode(...new Uint8Array(digest)));
      if (cancelled()) return;
      const original = current.current.batch.find(
        (a) => a.item.sourceHash === sourceHash,
      );
      if (original && job.mode === "new") {
        const { batch, jobs } = current.current;
        change({
          batch: [
            ...batch,
            {
              ...original,
              keep: undefined,
              item: { ...original.item, id: job.id },
            },
          ],
          jobs: jobs.slice(1),
        });
        return;
      }
      const next = await processPhoto(job.file, infer);
      next.item.sourceHash = sourceHash;
      if (cancelled()) return;
      next.item.id = job.id;
      next.item.fingerprint = await fingerprint(next.item.pics[0]);
      if (cancelled()) return;
      if (job.mode === "new") {
        const match = library.find((a) => a.sourceHash === sourceHash);
        if (match) {
          next.item = {
            ...next.item,
            name: match.name,
            cat: match.cat,
            detail: match.detail,
          };
        } else if (
          tag &&
          !next.issues.some((x) => x.includes("cutout unavailable"))
        ) {
          try {
            const { name, cat, uncertain, ...labels } = await tag(
              next.item.pics[0],
            );
            next.item.name = name;
            next.labels = labels;
            if (cats.includes(cat)) next.item.cat = cat;
            if (
              !name ||
              !labels.type ||
              !labels.color ||
              uncertain ||
              !cats.includes(cat)
            )
              next.issues.push("Check identification");
          } catch {
            next.issues.push("Gemini unavailable. Check the details manually.");
          }
        }
        if (!next.item.name.trim()) next.issues.push("Add an item name");
      }
      if (cancelled()) return;
      const { batch, jobs } = current.current;
      const rows =
        job.mode === "new"
          ? [...batch, next]
          : batch.map((a) => {
              if (a.item.id !== job.target) return a;
              if (job.mode === "replace")
                return {
                  ...a,
                  checked: false,
                  keep: undefined,
                  issues: next.issues,
                  raw: next.raw,
                  item: {
                    ...a.item,
                    fingerprint: next.item.fingerprint,
                    sourceHash,
                    pics: [next.item.pics[0], ...a.item.pics.slice(1)],
                  },
                };
              return {
                ...a,
                checked: false,
                angles: [...(a.angles || []), next.raw],
                issues: [...a.issues, ...next.issues],
                item: { ...a.item, pics: [...a.item.pics, next.item.pics[0]] },
              };
            });
      change({ batch: rows, jobs: jobs.slice(1) });
    })().catch(() => {
      if (cancelled()) return;
      setError("Couldn’t read " + job.file.name + ". Try a JPEG, PNG or WebP.");
      change({ ...current.current, jobs: current.current.jobs.slice(1) });
    });
    return () => {
      stopped = true;
    };
  }, [job, phase, storageError]);
  function edit(patch: Partial<Review>) {
    change({
      ...draft,
      batch: batch.map((a, i) => (i === index ? { ...a, ...patch } : a)),
    });
  }
  function update(change: Partial<Item>) {
    edit({ item: { ...r.item, ...change } });
  }
  function focus(id = "") {
    select(id);
    setView(0);
  }
  function remove() {
    change({ ...draft, batch: batch.filter((a) => a !== r) });
    focus();
  }
  function discard() {
    if (confirm("Discard this Sprint and its temporary photos?")) {
      worker.current?.terminate();
      worker.current = null;
      setStorageError(false);
      change(empty);
      focus();
      setPhase("active");
      setError("");
    }
  }
  function approve() {
    done(
      batch.map(({ item, labels }) => ({
        ...item,
        name: item.name.trim() || item.cat + " item",
        detail: [...(labels ? fields.map((k) => labels[k]) : []), item.detail]
          .filter(Boolean)
          .join(", "),
      })),
      !single,
    );
  }
  const [view, setView] = useState(0),
    src = r?.item.pics[view];
  useEffect(() => {
    pointers.current.clear();
    active.current = false;
    pinch.current = null;
    checkpoint.current = null;
    if (!r || !src) return;
    let valid = true;
    setZoom(1);
    undo.current = [];
    raw.current = null;
    Promise.all([canvas(src), canvas(r.angles?.[view - 1] || r.raw)]).then(
      ([img, o]) => {
        if (valid && c.current) {
          raw.current = o;
          checkpoint.current = img;
          c.current.parentElement?.scrollTo(0, 0);
          c.current.style.setProperty(
            "--ratio",
            String(img.width / img.height),
          );
          c.current.width = img.width;
          c.current.height = img.height;
          c.current.getContext("2d")!.drawImage(img, 0, 0);
        }
      },
    );
    return () => {
      valid = false;
    };
  }, [r?.item.id, view, r?.raw]);
  type EditorEvent = React.PointerEvent<HTMLDivElement>;
  function fingerPair() {
    const [a, b] = pointers.current.values();
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  function startGesture(e: EditorEvent) {
    const el = c.current;
    if (!el || !raw.current || !checkpoint.current || e.button !== 0) return;
    if (pointers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size > 1) {
      const pair = fingerPair();
      const rect = el.getBoundingClientRect();
      // Keep the same point on the photo under the moving midpoint.
      pinch.current = {
        distance: pair.distance,
        zoom,
        u: (pair.x - rect.left) / rect.width,
        v: (pair.y - rect.top) / rect.height,
      };
      // The first finger may have started a stroke before the second landed.
      if (active.current) {
        active.current = false;
        const ctx = el.getContext("2d")!;
        ctx.clearRect(0, 0, el.width, el.height);
        ctx.drawImage(checkpoint.current, 0, 0);
      }
    } else if (e.target === el) {
      active.current = true;
      paint(e);
    }
  }
  function moveGesture(e: EditorEvent) {
    const points = pointers.current;
    const point = points.get(e.pointerId);
    if (!point) return;
    point.x = e.clientX;
    point.y = e.clientY;
    const start = pinch.current;
    if (!start) return paint(e);
    const el = c.current;
    if (!el || points.size !== 2) return;
    const pair = fingerPair();
    const scale = Math.min(
      4,
      Math.max(1, (start.zoom * pair.distance) / start.distance),
    );
    // Apply the scale before measuring, even when React batches pointer events.
    el.style.setProperty("--zoom", String(scale));
    setZoom(scale);
    const rect = el.getBoundingClientRect();
    e.currentTarget.scrollBy(
      rect.left + start.u * rect.width - pair.x,
      rect.top + start.v * rect.height - pair.y,
    );
  }
  function endGesture(e: EditorEvent) {
    if (!pointers.current.delete(e.pointerId) || pointers.current.size) return;
    pinch.current = null;
    if (active.current) {
      undo.current = [...undo.current.slice(-3), src];
      commit();
    }
  }
  function paint(e: EditorEvent) {
    const el = c.current;
    if (!el || !raw.current || !active.current) return;
    const b = el.getBoundingClientRect(),
      scale = el.width / b.width,
      ctx = el.getContext("2d")!;
    ctx.save();
    ctx.beginPath();
    ctx.arc(
      (e.clientX - b.left) * scale,
      (e.clientY - b.top) * scale,
      size * scale,
      0,
      Math.PI * 2,
    );
    ctx.clip();
    if (brush === "erase") ctx.clearRect(0, 0, el.width, el.height);
    else ctx.drawImage(raw.current, 0, 0, el.width, el.height);
    ctx.restore();
  }
  function commit() {
    if (!active.current || !c.current) return;
    active.current = false;
    const snapshot = checkpoint.current?.getContext("2d");
    snapshot?.clearRect(0, 0, c.current.width, c.current.height);
    snapshot?.drawImage(c.current, 0, 0);
    update({
      pics: r.item.pics.map((x, i) =>
        i === view ? c.current!.toDataURL("image/webp", 0.97) : x,
      ),
    });
  }
  const count = batch.length + jobs.filter((j) => j.mode === "new").length;
  const progress = (
    <section className="sprint-status" aria-live="polite">
      <strong>
        {batch.length} of {count} processed · {flagged} need review
      </strong>
      <progress max={count || 1} value={batch.length} />
      <small>
        {storageError
          ? "Draft save failed. Check storage before closing."
          : phase === "resume"
            ? "Paused on this device"
            : writing
              ? "Saving on this device…"
              : pending
                ? "Processing photos…"
                : "Saved on this device"}
      </small>
    </section>
  );
  if (phase === "loading") return <p>{err || "Opening your closet…"}</p>;
  if (phase !== "active")
    return (
      <>
        <button
          className="capture-choice"
          aria-label="Add a piece"
          onClick={() => {
            // Single items are temporary. Leave any saved Sprint in IndexedDB.
            current.current = empty;
            setDraft(empty);
            setSingle(true);
            setPhase("active");
          }}
        >
          <Shirt />
          <span>
            <strong>Add a piece</strong>
            <small>Take or upload one photo, then review and save.</small>
          </span>
          <ChevronRight />
        </button>
        <button
          className="capture-choice"
          aria-label={phase === "resume" ? "Resume sprint" : "Closet Sprint"}
          onClick={() => setPhase("active")}
        >
          <Layers />
          <span>
            <strong>
              {phase === "resume" ? "Resume sprint" : "Closet Sprint"}
            </strong>
            <small>
              {phase === "resume"
                ? "Continue your saved batch on this device."
                : "Keep the camera open or select multiple photos. Review them together."}
            </small>
          </span>
          <ChevronRight />
        </button>
        {phase === "resume" && (
          <>
            {progress}
            <button onClick={discard}>Discard sprint</button>
          </>
        )}
      </>
    );
  return (
    <>
      <h2>
        {single ? (count ? "Review piece" : "Add a piece") : "Closet Sprint"}
      </h2>

      {single && !count && (
        <small>
          Fit the whole piece in the frame against a contrasting background. You
          can add more angles during review.
        </small>
      )}
      {!single && live && (
        <small>
          Tap Capture once per piece. Swap in the next item and keep shooting.
          Tap Finish capture to review everything together.
        </small>
      )}
      {!live && (!single || !count) && (
        <>
          {!single &&
            (!count ? (
              <>
                <p>
                  Add several pieces now and review them together at the end.
                </p>
                <div className="sprint-info">
                  <span>
                    <strong>Camera</strong> · Tap Capture for each piece. The
                    camera stays open until you tap Finish capture.
                  </span>
                  <span>
                    <strong>Upload</strong> · Select several photos at once, one
                    per piece. Use Add angle later for extra views.
                  </span>
                  <small>
                    Keep the whole piece in frame against a contrasting
                    background.
                  </small>
                </div>
              </>
            ) : (
              <small>
                {pending
                  ? "Keep adding pieces while Clad processes your photos."
                  : flagged
                    ? "Review the pieces marked ! below, then approve and save."
                    : "Check the thumbnails below, then approve and save to your closet."}{" "}
                Save &amp; exit keeps a draft for later.
              </small>
            ))}
          <div className="sprint-info">
            <button
              aria-pressed={!!tag}
              disabled={!available || !!pending || busy}
              onClick={() =>
                enable(!tag).catch(() =>
                  setError(
                    "Couldn’t change Gemini access. Check Models in Settings.",
                  ),
                )
              }
            >
              {tag ? "Disable" : "Enable"} Gemini identification
            </button>
            <small>
              {available
                ? "When enabled, new cutouts go to Gemini for labels. Material is an estimate. API charges may apply."
                : "Configure Gemini and AI access in Settings → Models for automatic labels."}
            </small>
          </div>
        </>
      )}
      {(!single || !count) && (
        <CameraInput
          multiple={!single}
          take={(files) => {
            if (single) setLive(false);
            add(files);
          }}
          onLive={setLive}
        />
      )}
      {single
        ? !!pending && <p role="status">Preparing your piece…</p>
        : (!!count || storageError) && progress}
      {err && <p role="alert">{err}</p>}
      {storageError && (
        <button
          onClick={async () => {
            try {
              persist.current = saveSprint(user, empty, draft, true);
              await persist.current;
              setStorageError(false);
            } catch {
              setError("Free up browser storage and try again.");
            }
          }}
        >
          Retry local save
        </button>
      )}
      {!single && !live && !!count && (
        <>
          <div className="row">
            <button disabled={writing || busy || storageError} onClick={close}>
              Save & exit
            </button>
            <button disabled={busy} onClick={discard}>
              Discard sprint
            </button>
          </div>
          <small>
            Drafts include original photos in this browser until saved to your
            closet or discarded.
          </small>
        </>
      )}
      {!live && !pending && !!batch.length && (
        <>
          {!single && (
            <div className="row sprint-strip">
              {batch.map((a, i) => (
                <button
                  key={a.item.id}
                  className={i === index ? "active" : ""}
                  title={a.item.name || "Piece " + (i + 1)}
                  onClick={() => focus(a.item.id)}
                >
                  {i + 1}
                  {needs[i] ? " !" : ""}
                  <img alt="" src={a.item.pics[0]} />
                </button>
              ))}
            </div>
          )}
          {!single && flagged > 0 && (!needs[index] || selected) && (
            <button onClick={() => focus()}>Review flagged pieces</button>
          )}
          {r && (
            <>
              {duplicate && (
                <div className="sprint-info">
                  <strong>
                    Possible duplicate · {duplicate.name || "Earlier piece"}
                  </strong>
                  <div className="row">
                    <button onClick={remove}>Skip duplicate</button>
                    {duplicates.filter(
                      (d, i) =>
                        d &&
                        d.sourceHash &&
                        d.sourceHash === batch[i].item.sourceHash,
                    ).length > 1 && (
                      <button
                        onClick={() => {
                          change({
                            ...draft,
                            batch: batch.filter(
                              (row, i) =>
                                !duplicates[i] ||
                                !duplicates[i]?.sourceHash ||
                                duplicates[i]?.sourceHash !==
                                  row.item.sourceHash,
                            ),
                          });
                          focus();
                        }}
                      >
                        Skip all identical photos
                      </button>
                    )}
                    <button onClick={() => edit({ keep: duplicate.id })}>
                      Keep both
                    </button>
                  </div>
                </div>
              )}
              {r.issues.length > 0 && !r.checked && (
                <small>
                  {r.issues
                    .filter(
                      (x) => !r.item.name.trim() || x !== "Add an item name",
                    )
                    .join(" · ")}
                </small>
              )}
              <div
                className={"editor " + bg}
                onPointerDown={startGesture}
                onPointerMove={moveGesture}
                onPointerUp={endGesture}
                onPointerCancel={endGesture}
                onLostPointerCapture={endGesture}
              >
                <canvas
                  ref={c}
                  style={{ "--zoom": zoom } as React.CSSProperties}
                />
              </div>
              <small>
                Pinch to zoom, drag with two fingers to pan, or brush with one
                finger.
              </small>
              <div className="row">
                {["restore", "erase"].map((s) => (
                  <button
                    key={s}
                    className={brush === s ? "active" : ""}
                    onClick={() => setBrush(s)}
                  >
                    {s}
                  </button>
                ))}
                <button
                  aria-label="Undo brush"
                  onClick={async () => {
                    const old = undo.current.pop();
                    if (old && c.current) {
                      const ctx = c.current.getContext("2d")!;
                      ctx.clearRect(0, 0, c.current.width, c.current.height);
                      ctx.drawImage(await canvas(old), 0, 0);
                      active.current = true;
                      commit();
                    }
                  }}
                >
                  <Undo2 />
                </button>
                <button
                  onClick={() => {
                    if (!raw.current || !c.current) return;
                    const el = c.current,
                      ctx = el.getContext("2d")!;
                    undo.current = [...undo.current.slice(-3), src];
                    ctx.clearRect(0, 0, el.width, el.height);
                    ctx.drawImage(raw.current, 0, 0);
                    active.current = true;
                    commit();
                  }}
                >
                  Restore all
                </button>
                <select
                  aria-label="Backdrop"
                  value={bg}
                  onChange={(e) => setBg(e.target.value)}
                >
                  <option value="check">Grid</option>
                  <option>White</option>
                  <option>Black</option>
                </select>
              </div>
              <label>
                Zoom <span aria-hidden="true">{zoom.toFixed(1)}×</span>
                <input
                  type="range"
                  min="1"
                  max="4"
                  step=".01"
                  value={zoom}
                  onChange={(e) => setZoom(+e.target.value)}
                />
              </label>
              <label>
                Brush
                <input
                  type="range"
                  min="2"
                  max="45"
                  value={size}
                  onChange={(e) => setSize(+e.target.value)}
                />
              </label>

              <input
                placeholder="Item name"
                value={r.item.name}
                onChange={(e) => update({ name: e.target.value })}
              />
              <select
                aria-label="Category"
                value={r.item.cat}
                onChange={(e) => update({ cat: e.target.value as Item["cat"] })}
              >
                {cats.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              {r.labels && (
                <div className="sprint-fields">
                  {fields.map((k) => (
                    <label key={k}>
                      {k}
                      <input
                        value={r.labels![k]}
                        onChange={(e) =>
                          edit({
                            labels: { ...r.labels!, [k]: e.target.value },
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              )}
              <input
                placeholder={r.labels ? "Notes" : "Color, fabric, brand"}
                value={r.item.detail}
                onChange={(e) => update({ detail: e.target.value })}
              />
              <p>
                Optional •{" "}
                {r.item.cat === "Shoes"
                  ? "Add a side or sole view."
                  : r.item.cat === "Bags"
                    ? "Show straps and hardware."
                    : "Add a back view or close-up of a pattern or logo."}
              </p>
              <div className="row">
                {r.item.pics.map((_, i) => (
                  <button
                    key={i}
                    className={view === i ? "active" : ""}
                    onClick={() => setView(i)}
                  >
                    View {i + 1}
                  </button>
                ))}
                <label className="btn">
                  Add angle
                  <input
                    className="sr"
                    type="file"
                    accept="image/*"
                    disabled={!!pending}
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        setView(r.item.pics.length);
                        add(Array.from(e.target.files), "angle");
                      }
                    }}
                  />
                </label>
                <label className="btn">
                  Replace front
                  <input
                    className="sr"
                    type="file"
                    disabled={!!pending}
                    accept="image/*"
                    onChange={(e) => {
                      setView(0);
                      add(Array.from(e.target.files || []), "replace");
                    }}
                  />
                </label>
                <button disabled={!!pending} onClick={remove}>
                  <X /> Remove
                </button>
              </div>
              {!single && needs[index] && !duplicate && (
                <button
                  onClick={() => {
                    edit({ checked: true });
                    focus();
                  }}
                >
                  Mark reviewed
                </button>
              )}
            </>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              writing ||
              duplicates.some(Boolean) ||
              batch.some(
                (a) =>
                  !a.checked &&
                  !!a.issues.length &&
                  a.issues.some((x) => x !== "Add an item name") &&
                  batch.length > 1,
              )
            }
            onClick={approve}
          >
            {single ? "Save piece" : `Approve ${batch.length} and save`}
          </button>
        </>
      )}
    </>
  );
}
