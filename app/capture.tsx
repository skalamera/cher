import { useState, useEffect, useRef } from "react";
import { cats, uid, type Item } from "../lib/model";
import { Camera, Upload, X, Undo2 } from "lucide-react";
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
  return (await canvas(src, 1024)).toDataURL("image/webp", 0.91);
}
type Review = { item: Item; raw: string; issues: string[] };
async function processPhoto(file: File) {
  const c = await canvas(file),
    ctx = c.getContext("2d")!,
    w = c.width,
    h = c.height,
    raw = c.toDataURL("image/jpeg", 0.96);
  const pixels = ctx.getImageData(0, 0, w, h).data.buffer;
  const worker = new Worker("/mask.js");
  try {
    const result = await new Promise<{ pixels: ArrayBuffer; issues: string[] }>(
      (resolve, reject) => {
        worker.onmessage = (e) => resolve(e.data);
        worker.onerror = reject;
        worker.postMessage({ pixels, w, h }, [pixels]);
      },
    );
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(result.pixels), w, h),
      0,
      0,
    );
    return {
      item: {
        id: uid(),
        name: "",
        cat: "Other",
        detail: "",
        pics: [c.toDataURL("image/webp", 0.97)],
      },
      raw,
      issues: result.issues,
    } as Review;
  } finally {
    worker.terminate();
  }
}
export function CameraInput({
  take,
  body = false,
  multiple = false,
}: {
  take: (f: File[]) => void;
  body?: boolean;
  multiple?: boolean;
}) {
  const [live, setLive] = useState(false),
    [time, setTime] = useState(0),
    [error, setError] = useState(""),
    v = useRef<HTMLVideoElement>(null);
  useEffect(() => {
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
    c.toBlob(
      (b) => {
        if (b) take([new File([b], "capture.jpg", { type: b.type })]);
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
          onClick={() => {
            if (!navigator.mediaDevices)
              return setError("Camera requires HTTPS. Use upload instead.");
            setLive(!live);
            setTime(0);
          }}
        >
          <Camera />
          {live ? "Close camera" : "Camera"}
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
            <button disabled={!!time} onClick={snap}>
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
export function Sprint({
  done,
  tag,
}: {
  done: (items: Item[]) => void;
  tag?: (pic: string) => Promise<Partial<Item>>;
}) {
  const [batch, setBatch] = useState<Review[]>([]),
    [pending, setPending] = useState(0),
    [err, setError] = useState(""),
    [index, setIndex] = useState(0),
    [brush, setBrush] = useState("restore"),
    [bg, setBg] = useState("check"),
    [zoom, setZoom] = useState(1),
    [size, setSize] = useState(14);
  const queue = useRef(Promise.resolve()),
    c = useRef<HTMLCanvasElement>(null),
    raw = useRef<HTMLCanvasElement | null>(null),
    undo = useRef<string[]>([]),
    active = useRef(false),
    r = batch[index];
  function add(files: File[], mode = "new") {
    for (const f of files) {
      setPending((n) => n + 1);
      queue.current = queue.current.then(async () => {
        try {
          const next = await processPhoto(f);
          if (tag && mode === "new")
            try {
              const t = await tag(next.item.pics[0]);
              if (t.cat && cats.includes(t.cat)) next.item.cat = t.cat;
              next.item.name = t.name || "";
              next.item.detail = t.detail || "";
            } catch {
              setError("Auto-tagging unavailable. Enter the details below.");
            }
          setBatch((old) =>
            mode === "new"
              ? [...old, next]
              : old.map((a, i) =>
                  i !== index
                    ? a
                    : mode === "replace"
                      ? {
                          ...next,
                          item: {
                            ...a.item,
                            pics: [next.item.pics[0], ...a.item.pics.slice(1)],
                          },
                        }
                      : {
                          ...a,
                          item: {
                            ...a.item,
                            pics: [...a.item.pics, next.item.pics[0]],
                          },
                          issues: [...a.issues, ...next.issues],
                        },
                ),
          );
        } catch {
          setError("Could not read that photo. Try a JPEG, PNG or WebP.");
        } finally {
          setPending((n) => n - 1);
        }
      });
    }
  }
  function update(change: Partial<Item>) {
    setBatch((old) =>
      old.map((a, i) =>
        i === index ? { ...a, item: { ...a.item, ...change } } : a,
      ),
    );
  }
  const [view, setView] = useState(0),
    src = r?.item.pics[view];
  const originals = useRef(new Map<string, string>());
  useEffect(() => {
    if (!r || !src) return;
    let valid = true;
    undo.current = [];
    raw.current = null;
    Promise.all([
      canvas(src),
      canvas(originals.current.get(r.item.id + ":" + view) || r.raw),
    ]).then(([img, o]) => {
      if (valid && c.current) {
        raw.current = o;
        c.current.width = img.width;
        c.current.height = img.height;
        c.current.getContext("2d")!.drawImage(img, 0, 0);
      }
    });
    return () => {
      valid = false;
    };
  }, [r?.item.id, view, r?.raw]);
  function paint(e: React.PointerEvent<HTMLCanvasElement>) {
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
    update({
      pics: r.item.pics.map((x, i) =>
        i === view ? c.current!.toDataURL("image/webp", 0.97) : x,
      ),
    });
  }
  return (
    <>
      <h2>Closet Sprint</h2>
      <p>
        Use a plain, contrasting background. Keep the whole piece in frame with
        light on both sides.
      </p>
      <CameraInput multiple take={(files) => add(files)} />
      <p>
        {pending
          ? "Processing " + pending + "…"
          : batch.length +
            " pieces · " +
            batch.filter((x) => x.issues.length).length +
            " flagged"}
      </p>
      {err}
      <div className="row">
        {batch.map((a, i) => (
          <button
            key={a.item.id}
            className={i === index ? "active" : ""}
            onClick={() => {
              setIndex(i);
              setView(0);
            }}
          >
            {i + 1}
            {a.issues.length ? " !" : ""}
          </button>
        ))}
      </div>
      {r && (
        <>
          <div className={"editor " + bg}>
            <canvas
              ref={c}
              style={{ width: zoom * 100 + "%" }}
              onPointerDown={(e) => {
                if (!raw.current) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                active.current = true;
                undo.current = [...undo.current.slice(-3), src];
                paint(e);
              }}
              onPointerMove={paint}
              onPointerUp={commit}
              onPointerCancel={commit}
            />
          </div>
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
            Zoom
            <input
              type="range"
              min="1"
              max="4"
              step=".25"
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
          <p>{r.issues.join(" · ")}</p>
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
          <input
            placeholder="Color, fabric, brand"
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
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setPending((n) => n + 1);
                  try {
                    const a = await processPhoto(file);
                    originals.current.set(
                      r.item.id + ":" + r.item.pics.length,
                      a.raw,
                    );
                    update({ pics: [...r.item.pics, a.item.pics[0]] });
                    setView(r.item.pics.length);
                  } catch {
                    setError("Try another photo.");
                  } finally {
                    setPending((n) => n - 1);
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
            <button
              disabled={!!pending}
              onClick={() => {
                setBatch(batch.filter((_, i) => i !== index));
                setIndex(0);
                setView(0);
              }}
            >
              <X />
              Remove
            </button>
          </div>
          <button
            className="primary"
            disabled={!!pending}
            onClick={() =>
              done(
                batch.map(({ item }) => ({
                  ...item,
                  name: item.name.trim() || item.cat + " item",
                })),
              )
            }
          >
            Approve {batch.length} and save
          </button>
        </>
      )}
    </>
  );
}
