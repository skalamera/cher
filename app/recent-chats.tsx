import { useEffect, useRef, useState } from "react";
import { Check, Ellipsis, SquarePen, Trash2, X } from "lucide-react";
import type { Data } from "../lib/model";

type Chat = Data["chats"][number];

export function RecentChats({
  chats,
  active,
  busy,
  open,
  rename,
  remove,
}: {
  chats: Chat[];
  active: string;
  busy: boolean;
  open: (chat: Chat) => void;
  rename: (id: string, title: string) => void;
  remove: (chat: Chat) => void;
}) {
  const [actions, setActions] = useState<{
    id: string;
    mode: "menu" | "rename" | "swipe";
  }>();
  const row = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const close = () => setActions(undefined);

  useEffect(() => {
    if (!actions) return;
    function outside(e: MouseEvent) {
      if (!row.current?.contains(e.target as Node)) close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("click", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [actions]);

  return (
    <section className="recent" aria-label="Recent chats">
      <small>Recent chats</small>
      {!chats.length && <small>No chats yet</small>}
      {chats.map((c) => {
        const mode = actions?.id === c.id ? actions.mode : undefined;
        const del = (
          <button
            className="chat-delete"
            disabled={busy}
            onClick={() => {
              close();
              remove(c);
            }}
          >
            <Trash2 />
            Delete
          </button>
        );
        return (
          <div
            key={c.id}
            ref={mode ? row : null}
            className={"chat-row" + (active === c.id ? " active" : "")}
            onTouchStart={(e) => {
              const t = e.touches[0];
              start.current =
                e.touches.length === 1 && mode !== "rename"
                  ? { x: t.clientX, y: t.clientY }
                  : null;
            }}
            onTouchCancel={() => {
              start.current = null;
            }}
            onTouchEnd={(e) => {
              const origin = start.current;
              start.current = null;
              if (!origin) return;
              const t = e.changedTouches[0],
                dx = t.clientX - origin.x;
              if (
                Math.abs(dx) < 48 ||
                Math.abs(dx) < Math.abs(t.clientY - origin.y) * 1.5
              )
                return;
              if (dx < 0) setActions({ id: c.id, mode: "swipe" });
              else close();
            }}
          >
            {mode === "rename" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = String(
                    new FormData(e.currentTarget).get("title"),
                  ).trim();
                  if (title && !busy) {
                    rename(c.id, title);
                    close();
                  }
                }}
              >
                <input
                  autoFocus
                  onFocus={(e) => e.target.select()}
                  name="title"
                  aria-label="Chat title"
                  defaultValue={c.title}
                  required
                  pattern={".*\\S.*"}
                  maxLength={100}
                />
                <button disabled={busy} aria-label="Save chat title">
                  <Check />
                </button>
                <button
                  type="button"
                  aria-label="Cancel rename"
                  onClick={close}
                >
                  <X />
                </button>
              </form>
            ) : (
              <>
                <div className="chat-line">
                  <button
                    className="chat-title"
                    title={c.title}
                    onClick={() => {
                      close();
                      open(c);
                    }}
                  >
                    {c.title}
                  </button>
                  {mode === "swipe" ? (
                    del
                  ) : (
                    <button
                      aria-label={"Options for " + c.title}
                      aria-expanded={mode === "menu"}
                      onClick={() =>
                        mode ? close() : setActions({ id: c.id, mode: "menu" })
                      }
                    >
                      <Ellipsis />
                    </button>
                  )}
                </div>
                {mode === "menu" && (
                  <div className="chat-actions">
                    <button
                      onClick={() => setActions({ id: c.id, mode: "rename" })}
                    >
                      <SquarePen />
                      Rename
                    </button>
                    {del}
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
