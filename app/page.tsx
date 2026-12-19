"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  PanelLeft,
  Plus,
  Shirt,
  CalendarDays,
  ChartNoAxesColumn,
  Settings2,
  ArrowUp,
  Check,
  Sun,
  CloudSun,
  Heart,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  X,
  Menu,
  Camera,
  SlidersHorizontal,
  SquarePen,
  Ellipsis,
  History,
  Shuffle,
  Trash2,
  Download,
  Upload,
  Link2,
  LogOut,
  Layers,
} from "lucide-react";
import {
  Data,
  Item,
  uid,
  date,
  at,
  key,
  wear,
  initial,
  cats,
  count,
  combos,
  learn,
} from "../lib/model";
import { read, write, backup, restore } from "../lib/store";
import {
  api,
  style,
  renderLook,
  AI,
  context,
  lookup,
  relevant,
  bounds,
} from "../lib/client";
import { Pic } from "./pic";
import { Dashboard } from "./dashboard";
import { Sprint, CameraInput, canvas, small } from "./capture";
type Session = {
  demo?: boolean;
  member?: { id: string; consent: boolean };
  gmail?: boolean;
  openai?: boolean;
  gemini?: boolean;
};
function Star() {
  return (
    <svg className="star" viewBox="0 0 32 32" fill="currentColor" aria-hidden>
      <path d="M16 0Q17 15 32 16Q17 17 16 32Q15 17 0 16Q15 15 16 0" />
    </svg>
  );
}
function Brand() {
  return (
    <span className="brand">
      Cher
      <Star />
    </span>
  );
}
export default function Home() {
  const [session, setSession] = useState<Session>(),
    [data, setData] = useState<Data>(),
    [error, setError] = useState("");
  useEffect(() => {
    (async () => {
      try {
        if (
          "serviceWorker" in navigator &&
          process.env.NODE_ENV === "production"
        )
          navigator.serviceWorker.register("/sw.js").catch(() => {});
        const s = navigator.onLine
          ? await api("session")
          : { demo: localStorage.last === "demo", offline: true };
        setSession(s);
        const user = s.demo
          ? "demo"
          : s.member?.id || (s.offline && localStorage.last);
        if (user) {
          const d = await read(user);
          if (!d && s.offline) throw Error("Reconnect to open Cher.");
          localStorage.last = user;
          const ready = d || initial(s.demo);
          if (!d) await write(user, ready);
          setData(ready);
        }
      } catch {
        setError(
          "Unable to open the local closet. Check browser storage and reconnect.",
        );
      }
    })();
  }, []);
  if (data && session) return <Closet s={session} start={data} />;
  return (
    <div className="auth">
      <Brand />
      {error ||
        (!session ? (
          "Opening your closet…"
        ) : (
          <>
            <h1>Your personal stylist</h1>
            <p>Sign in with your invitation or return to your closet.</p>
            {["Google", "Apple"].map((n) => (
              <button
                key={n}
                onClick={async () => {
                  try {
                    location.assign(
                      (
                        await api("login", {
                          kind: n.toLowerCase(),
                          invitation: new URLSearchParams(
                            location.hash.slice(1),
                          ).get("invite"),
                        })
                      ).url,
                    );
                  } catch {
                    setError(
                      "Sign-in requires configured credentials and an invitation.",
                    );
                  }
                }}
              >
                Continue with {n}
              </button>
            ))}
          </>
        ))}
    </div>
  );
}
function Closet({ s, start }: { s: Session; start: Data }) {
  const demo = !!s.demo,
    user = demo ? "demo" : s.member?.id || localStorage.last;
  const [d, setData] = useState(start),
    latest = useRef(d),
    [view, setView] = useState("Today"),
    [side, setSide] = useState(true),
    [drawer, setDrawer] = useState(false),
    [modal, setModal] = useState(!start.name ? "Settings" : ""),
    [text, setText] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(""),
    [consent, setConsent] = useState(!!s.member?.consent),
    consented = useRef(consent),
    [today, setToday] = useState(date()),
    [day, setDay] = useState(date()),
    [selected, setSelected] = useState(start.plans[date()]?.looks[0] || []),
    [chat, setChat] = useState(""),
    [filter, setFilter] = useState(""),
    [cat, setCat] = useState("All"),
    [edit, setEdit] = useState(""),
    [item, setItem] = useState<Item>(),
    [idx, setIdx] = useState(0),
    [pass, setPass] = useState(""),
    [access, setAccess] = useState(""),
    [angle, setAngle] = useState(0),
    [refInput, setRefInput] = useState(""),
    [showMenu, setShowMenu] = useState(false),
    [returned, setReturned] = useState("Today");
  useEffect(() => {
    if (modal) setDrawer(false);
  }, [modal]);
  const main = useRef<HTMLDivElement>(null),
    prompt = useRef<HTMLInputElement>(null),
    running = useRef(false);
  const plan = d.plans[today],
    current = d.chats.find((a) => a.id === chat),
    look = lookup(d.items, selected),
    fav = d.favorites.some((a) => key(a) === key(selected)),
    logged = d.worn.some(
      (a) => a.day === today && key(a.ids) === key(selected),
    );
  const demoLook = demo && key(selected) === "0|1|2|3" && !d.refs[0],
    preview = d.previews[key(selected)];
  const save = useCallback(
    (patch: Partial<Data>) => {
      const nd = { ...latest.current, ...patch };
      latest.current = nd;
      setData(nd);
      write(user, nd).catch(() =>
        setMsg("Local save failed. Export a backup now and check storage."),
      );
    },
    [user],
  );
  function go(v: string) {
    setMsg("");
    setView(v);
    setDrawer(false);
    setShowMenu(false);
    setModal("");
    main.current?.scrollTo(0, 0);
    if (v === "Today") {
      setChat("");
      setSelected(latest.current.plans[date()]?.looks[0] || []);
    }
  }
  function studio(ids = selected) {
    setReturned(view === "Studio" ? returned : view);
    setSelected(ids.length ? ids : combos(d.items)[0] || []);
    go("Studio");
  }
  function pick(i: Item) {
    setItem({ ...i });
    setIdx(0);
    setModal("Piece");
  }
  function run(label: string, job: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(label);
    job()
      .catch((e) => setMsg(e.message || "Could not finish. Try again."))
      .finally(() => {
        running.current = false;
        setBusy("");
      });
  }
  const ai: AI = async (task, ctx, images = []) => {
    if (!consented.current || demo)
      throw Error(
        demo
          ? "Live AI requires a configured invitation. This demo uses local suggestions."
          : "Enable AI in Settings first.",
      );
    return api("ai", {
      provider: latest.current.provider,
      task,
      context: JSON.stringify(ctx),
      images,
    });
  };
  async function previewFor(ids: string[]) {
    if (!ids.length) return;
    if (demo) {
      setMsg(
        key(ids) === "0|1|2|3"
          ? "Sample preview ready."
          : "This demo shows cutouts. Personal try-ons require a configured provider.",
      );
      return;
    }
    const state = latest.current;
    if (state.previews[key(ids)] || !state.refs[0]) {
      if (!state.refs[0])
        setMsg("Add your front photo in Settings to see a try-on.");
      return;
    }
    const image = await renderLook(state, ids, ai);
    if (consented.current && latest.current.refs === state.refs)
      save({ previews: { ...latest.current.previews, [key(ids)]: image } });
  }
  async function recommend(which: string, force = false) {
    const state = latest.current;
    if (!state.items.length || (!force && state.plans[which])) return;
    const ctx = await context(state, which, demo);
    const r = demo
      ? null
      : await style(
          state,
          "Suggest an outfit for this day and two alternatives.",
          which,
          ai,
          ctx,
          [],
        );
    const looks = r?.looks.length ? r.looks : combos(state.items);
    save({
      plans: {
        ...latest.current.plans,
        [which]: {
          looks,
          weather: ctx.weather,
          summary: r?.text || "Try this combination from your closet.",
        },
      },
    });
    if (which === today) {
      setSelected(looks[0]);
      setBusy("Checking your try-on…");
      if (!demo) await previewFor(looks[0]);
    }
  }
  async function daily() {
    const which = date();
    async function once() {
      const stored = await read(user);
      if (stored?.plans[which]) {
        const fresh = stored.plans[which];
        setData(stored);
        latest.current = stored;
        setSelected(fresh.looks[0]);
        return;
      }
      await recommend(which);
    }
    if (navigator.locks)
      await navigator.locks.request("cher-day-" + user + "-" + which, once);
    else await once();
  }
  const attempted = useRef("");
  useEffect(() => {
    if (!s.member || !navigator.onLine) return;
    const check = () => {
      if (document.visibilityState === "visible" && localStorage.last !== user)
        location.reload();
    };
    window.addEventListener("storage", check);
    return () => window.removeEventListener("storage", check);
  }, [user]);
  useEffect(() => {
    if (!demo || plan || !d.items.length || (emptyDemo && view !== "Today"))
      return;
    const looks = combos(d.items);
    save({
      plans: {
        ...latest.current.plans,
        [today]: {
          summary: "A fresh combination from your demo wardrobe.",
          weather: "64°F · Partly cloudy",
          looks,
        },
      },
    });
    setSelected(looks[0]);
  }, [today, demo, plan, d.items.length, view]);
  useEffect(() => {
    const f = () => setToday(date()),
      timer = setInterval(f, 60000);
    window.addEventListener("focus", f);
    const resume = () => {
      if (!demo && !s.member) {
        location.reload();
        return;
      }
      attempted.current = "";
      if (
        !latest.current.plans[date()] &&
        latest.current.items.length &&
        consented.current
      )
        run("Planning…", daily);
    };
    window.addEventListener("online", resume);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", f);
      window.removeEventListener("online", resume);
    };
  }, []);
  useEffect(() => {
    if (
      !demo &&
      consent &&
      d.items.length &&
      d.name &&
      !plan &&
      !busy &&
      attempted.current !== today &&
      navigator.onLine
    ) {
      attempted.current = today;
      run("Choosing your look…", daily);
    }
  }, [consent, today, d.items.length, d.name, plan, busy]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(""), 6000);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    if (modal !== "Settings") setPass("");
    if (modal === "Connectors" && !demo)
      api("events", bounds(today))
        .then((r) =>
          setAccess(
            (r.connected ? "Calendar connected" : "Calendar disconnected") +
              (r.mail ? " · Gmail connected" : ""),
          ),
        )
        .catch(() => setAccess("Reconnect to refresh permissions."));
  }, [modal]);
  useEffect(() => {
    if (view === "Chat") main.current?.scrollTo(0, main.current.scrollHeight);
  }, [current, view]);
  function record(ids: string[], when = today, editing = "") {
    const nd = wear(latest.current, when, ids, editing);
    if (nd === latest.current) {
      setMsg("Choose a different outfit or a valid date.");
      return;
    }
    save(nd);
    setEdit("");
    setModal("");
    setMsg("Recorded in your calendar.");
  }
  function log(ids: string[], when: string, id = "") {
    setDay(when);
    setSelected(ids);
    setEdit(id);
    setModal("Record outfit");
  }
  function toggle(id: string) {
    setSelected(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  }
  function note(value: string, source = "You") {
    if (value.trim() && !latest.current.notes.some((n) => n.text === value))
      save({
        notes: [
          ...latest.current.notes,
          { text: value.trim(), source, id: uid() },
        ],
      });
  }
  function answer(q: string, response: string, ids?: string[]) {
    const chats = latest.current.chats,
      thread = chats.find((c) => c.id === chat) || {
        id: uid(),
        title: q.slice(0, 46),
        messages: [],
      };
    const next = {
      ...thread,
      messages: [
        ...thread.messages,
        { user: true, text: q },
        { user: false, text: response, ids },
      ],
    };
    save({ chats: [next, ...chats.filter((c) => c.id !== next.id)] });
    setChat(next.id);
    setView("Chat");
    setModal("");
    if (ids?.length) setSelected(ids);
  }
  function send(q = text.trim()) {
    if (!q || busy) return;
    setText("");
    setShowMenu(false);
    const ago = q.match(/(\d+) days? ago/i);
    let dayQ =
      q.match(/\d{4}-\d\d-\d\d/)?.[0] ||
      date(ago ? -Number(ago[1]) : /yesterday/i.test(q) ? -1 : 0);
    if (/what (did i wear|was i wearing)/i.test(q)) {
      const named = q.match(
        /sunday|monday|tuesday|wednesday|thursday|friday|saturday/i,
      );
      if (named) {
        const offset =
          (new Date().getDay() -
            [
              "sunday",
              "monday",
              "tuesday",
              "wednesday",
              "thursday",
              "friday",
              "saturday",
            ].indexOf(named[0].toLowerCase()) +
            7) %
          7;
        dayQ = date(-(offset || 7));
      }
      const outfits = d.worn.filter((a) => a.day === dayQ);
      answer(
        q,
        outfits.length
          ? "On " +
              dayQ +
              " you wore " +
              outfits
                .map((a) =>
                  lookup(d.items, a.ids)
                    .map((i) => i.name)
                    .join(", "),
                )
                .join(" and later ") +
              "."
          : "No outfit recorded for " + dayQ + ".",
        outfits[0]?.ids,
      );
      return;
    }
    if (
      /^(remember |i (prefer|hate|love|dislike|never wear|don.t like) )/i.test(
        q,
      )
    ) {
      note(q, "Chat");
      answer(q, "I’ll remember that. You can change it in Memory.");
      return;
    }
    if (demo || !consent) {
      if (!d.items.length) {
        answer(q, "Add your first piece in Closet to get started.");
        return;
      }
      const words = q
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 2);
      const pin = relevant(d, q)[0],
        ids = combos(d.items, pin)[0];
      if (/\bi wore/i.test(q)) {
        const exact = d.items.filter((i) =>
          words.some((w) => i.name.toLowerCase().split(/\W+/).includes(w)),
        );
        log(exact.length ? exact.map((i) => i.id) : [], dayQ);
        return;
      }

      answer(
        q,
        "Local suggestion • " +
          lookup(d.items, ids)
            .map((i) => i.name)
            .join(" + ") +
          ". Open Studio to swap any piece.",
        ids,
      );
      return;
    }
    run("Cher is thinking…", async () => {
      const ctx = /weather|wear to|today|tomorrow|meeting|event/i.test(q)
        ? await context(d, /tomorrow/i.test(q) ? date(1) : dayQ, false)
        : { weather: "", events: [] };
      const r = await style(
        d,
        q,
        dayQ,
        ai,
        ctx,
        selected,
        current?.messages.slice(-2).map((m) => m.text),
      );
      if (r.memory && /\b(i|my|remember)\b/i.test(q)) note(r.memory, "Chat");
      answer(q, r.text, r.looks[0]);
      if (r.wear.length)
        log(
          lookup(d.items, r.wear).map((i) => i.id),
          /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : dayQ,
        );
    });
  }
  const [emptyDemo, setEmptyDemo] = useState(false);
  const filtered = d.items.filter(
    (i) =>
      (cat === "All" || i.cat === cat) &&
      (i.name + " " + i.detail).toLowerCase().includes(filter.toLowerCase()),
  );
  const top = [
    ["Today", Sun],
    ["Closet", Shirt],
    ["Studio", Layers],
    ["Calendar", CalendarDays],
    ["Dashboard", ChartNoAxesColumn],
  ] as const;
  function swapChat(ids: string[], i: Item) {
    const alt = d.items.find((a) => a.cat === i.cat && !ids.includes(a.id));
    if (!alt) return studio(ids);
    const next = ids.map((x) => (x === i.id ? alt.id : x));
    answer(
      "Swap " + i.name,
      "I kept the other pieces and added " + alt.name + ".",
      next,
    );
  }
  const strip = (ids: string[]) => (
    <div className="strip">
      {lookup(d.items, ids).map((i) => (
        <button
          key={i.id}
          title={view === "Chat" ? "Swap " + i.name : i.name}
          onClick={() => (view === "Chat" ? swapChat(ids, i) : pick(i))}
        >
          <Pic src={i.pics[0]} label={i.name} />
        </button>
      ))}
    </div>
  );
  const buttons = (ids: string[]) => (
    <div className="row">
      <button onClick={() => studio(ids)}>
        <SlidersHorizontal />
        Edit in Studio
      </button>
      <button onClick={() => log(ids, today)}>Log outfit</button>
    </div>
  );
  const mark = () =>
    save({
      favorites: fav
        ? d.favorites.filter((a) => key(a) !== key(selected))
        : [...d.favorites, selected],
    });
  const add = () => setModal("Add pieces");
  const greeting = new Date().getHours();
  const chatView = view === "Chat" || view === "Today";
  const group = plan?.looks || [];
  const alt = group.findIndex((a) => key(a) === key(selected));
  function remix() {
    if (group.length < 2) return studio();
    setSelected(group[(alt + 1) % group.length]);
  }
  function swap(i: Item, delta = 1) {
    const options = d.items.filter(
      (a) => (a.cat === i.cat && !selected.includes(a.id)) || a.id === i.id,
    );
    if (options.length === 1) {
      setModal("Select pieces");
      return;
    }
    setSelected(
      selected.map((x) =>
        x === i.id
          ? options[
              (options.indexOf(i) + delta + options.length) % options.length
            ].id
          : x,
      ),
    );
  }
  return (
    <div
      className={
        "app " +
        (side ? "" : "hide ") +
        (drawer ? "open " : "") +
        (d.dark ? "dark" : "")
      }
    >
      {drawer && <div className="shade" onClick={() => setDrawer(false)} />}
      <aside>
        <header>
          <img
            className="cher-logo"
            src="/cher-transparent.svg"
            alt="Cher"
            width="112"
            height="75"
          />
          <button
            aria-label="Collapse sidebar"
            className="icon"
            onClick={() => {
              setSide(false);
              setDrawer(false);
            }}
          >
            <PanelLeft />
          </button>
        </header>
        <button
          className="new"
          onClick={() => {
            go("Chat");
            setChat("");
            setSelected([]);
            setText("");
            prompt.current?.focus();
          }}
        >
          <SquarePen />
          New chat
        </button>
        <nav>
          {top.map(([name, Icon]) => (
            <button
              className={view === name ? "active" : ""}
              key={name}
              onClick={() => (name === "Studio" ? studio() : go(name))}
            >
              <Icon />
              {name === "Studio" ? "Closet Studio" : name}
            </button>
          ))}
        </nav>
        <section className="recent">
          <small>Recent chats</small>
          {d.chats.map((c) => (
            <button
              className={chat === c.id && view === "Chat" ? "active" : ""}
              key={c.id}
              onClick={() => {
                go("Chat");
                setChat(c.id);
                setSelected(c.messages.at(-1)?.ids || []);
              }}
            >
              {c.title}
            </button>
          ))}
        </section>
        <nav>
          <button onClick={() => setModal("Connectors")}>
            <Link2 />
            Connectors
          </button>
          <button onClick={() => setModal("Settings")}>
            <Settings2 />
            Settings
          </button>
        </nav>
        <button className="profile" onClick={() => setModal("Settings")}>
          <span>{d.name[0]?.toUpperCase() || "C"}</span>
          <div>
            {d.name || "Profile"}
            <small>{demo ? "Demo closet" : d.provider}</small>
          </div>
          <Ellipsis />
        </button>
      </aside>
      <main>
        <header className="bar">
          <button
            className="icon mobile"
            aria-label="Open navigation"
            onClick={() => setDrawer(true)}
          >
            <Menu />
          </button>
          {!side && (
            <button
              aria-label="Expand navigation"
              className="icon desktop"
              onClick={() => setSide(true)}
            >
              <PanelLeft />
            </button>
          )}
          <span className="desktop">
            {view === "Today"
              ? at(today).toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })
              : view === "Studio"
                ? "Closet Studio"
                : view}
          </span>
          <img
            className="mobile cher-logo"
            src="/cher-transparent.svg"
            alt="Cher"
            width="78"
            height="52"
          />
          <button className="weather" onClick={() => setModal("Connectors")}>
            <CloudSun />
            {plan?.weather?.split(" · ")[0] || "Weather"}
            <span className="desktop">{demo ? "Partly cloudy" : ""}</span>
          </button>
        </header>
        <div className="scroll" ref={main}>
          <div className={"content " + (chatView ? "narrow" : "")}>
            {view === "Today" && (
              <>
                <h1>
                  {greeting < 12
                    ? "Good morning"
                    : greeting < 18
                      ? "Good afternoon"
                      : "Good evening"}
                  {d.name ? ", " + d.name : ""}
                  <span>.</span>
                </h1>
                <p className="intro">
                  {plan?.summary || "Let’s build a look from your closet."}
                </p>
                {!look.length ? (
                  <div className="blank">
                    <Star />
                    <h2>
                      {d.items.length
                        ? "Your day, your look"
                        : "Start with your favorites"}
                    </h2>
                    <button
                      className="primary"
                      onClick={() =>
                        d.items.length
                          ? consent
                            ? run("Choosing…", () => recommend(today, true))
                            : studio()
                          : add()
                      }
                    >
                      {d.items.length ? "Choose an outfit" : "Add clothing"}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="hero">
                      <div className={"portrait " + (demoLook ? "model" : "")}>
                        {preview ? (
                          <img src={preview} alt="Your generated try-on" />
                        ) : (
                          !demoLook && (
                            <div className="flat">
                              {look.map((i) => (
                                <Pic
                                  key={i.id}
                                  src={i.pics[0]}
                                  label={i.name}
                                />
                              ))}
                            </div>
                          )
                        )}
                        <button
                          className={"icon love " + (fav ? "liked" : "")}
                          onClick={mark}
                          aria-label={fav ? "Remove favorite" : "Save favorite"}
                        >
                          <Heart fill={fav ? "currentColor" : "none"} />
                        </button>
                      </div>
                      <div className="details">
                        <div className="eyebrow">
                          <Star />
                          {alt > 0 ? "Alternative " + alt : "Outfit of the day"}
                        </div>
                        <h2>
                          {demoLook
                            ? "Off-duty classic"
                            : alt > 0
                              ? "Another option"
                              : "Today’s edit"}
                        </h2>
                        <div className="pieces">
                          {look.map((i) => (
                            <button
                              key={i.id}
                              title={i.name}
                              onClick={() => pick(i)}
                            >
                              <div>
                                <Pic src={i.pics[0]} label={i.name} />
                              </div>
                              <span>{i.name}</span>
                            </button>
                          ))}
                        </div>
                        <div className="actions">
                          <button
                            className="primary"
                            disabled={logged}
                            onClick={() => record(selected)}
                          >
                            <Check />
                            {logged ? "Worn today" : "I wore this"}
                          </button>
                          <button onClick={() => studio()}>
                            <SlidersHorizontal />
                            Edit look
                          </button>
                        </div>
                        {!preview && !demoLook && (
                          <button
                            disabled={!!busy}
                            onClick={() =>
                              run("Creating preview…", () =>
                                previewFor(selected),
                              )
                            }
                          >
                            Try on
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="suggestions">
                      <button onClick={remix}>
                        <Shuffle />
                        Another look
                      </button>
                      <button
                        onClick={() => {
                          setModal("Swap a piece");
                        }}
                      >
                        <RefreshCw />
                        Swap a piece
                      </button>
                      <button
                        onClick={() => send("What did I wear yesterday?")}
                      >
                        <History />
                        Yesterday’s look
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
            {view === "Chat" && (
              <>
                {!current ? (
                  <div className="blank">
                    <Star />
                    <h1>What’s on your mind?</h1>
                    <button onClick={() => send("What did I wear yesterday?")}>
                      What did I wear yesterday?
                    </button>
                  </div>
                ) : (
                  current.messages.map((m, i) => (
                    <div key={i} className={m.user ? "question" : "reply"}>
                      {!m.user && <Star />}
                      <div>
                        {m.text}
                        {!!m.ids?.length && (
                          <>
                            {strip(m.ids)}
                            {buttons(m.ids)}
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}
            {view === "Closet" && (
              <>
                <div className="split">
                  <h1>My closet</h1>
                  <button className="primary" onClick={add}>
                    <Plus />
                    Add pieces
                  </button>
                </div>
                <input
                  type="search"
                  placeholder="Search by name, fabric or color"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
                <div className="row tabs">
                  {["All", ...cats, "Saved looks"].map((a) => (
                    <button
                      key={a}
                      className={cat === a ? "active" : ""}
                      onClick={() => setCat(a)}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                {cat === "Saved looks" ? (
                  d.favorites.length ? (
                    d.favorites.map((ids) => (
                      <div key={key(ids)}>
                        {strip(ids)}
                        {buttons(ids)}
                      </div>
                    ))
                  ) : (
                    "Tap a heart to save a look."
                  )
                ) : (
                  <div className="grid">
                    {filtered.map((i) => (
                      <button key={i.id} onClick={() => pick(i)}>
                        <div>
                          <Pic src={i.pics[0]} label={i.name} />
                        </div>
                        {i.name}
                        <small>{count(d, i.id)} wears</small>
                      </button>
                    ))}
                    {!filtered.length && "No pieces here yet."}
                  </div>
                )}
              </>
            )}
            {view === "Studio" && (
              <>
                <div className="split">
                  <h1>Closet Studio</h1>
                  <button
                    className="icon"
                    aria-label="Save look"
                    disabled={!look.length}
                    onClick={mark}
                  >
                    <Heart fill={fav ? "currentColor" : "none"} />
                  </button>
                </div>
                <div className="studio">
                  <section className="rails">
                    <div className="eyebrow">My wardrobe</div>
                    {look.map((i) => (
                      <div
                        key={i.id}
                        className="rail"
                        onTouchStart={(e) =>
                          (e.currentTarget.dataset.x = String(
                            e.touches[0].clientX,
                          ))
                        }
                        onTouchEnd={(e) => {
                          const dx =
                            e.changedTouches[0].clientX -
                            Number(e.currentTarget.dataset.x);
                          if (Math.abs(dx) > 55) swap(i, dx > 0 ? -1 : 1);
                        }}
                      >
                        <button
                          aria-label={"Previous " + i.cat}
                          onClick={() => swap(i, -1)}
                        >
                          <ChevronLeft />
                        </button>
                        <div>
                          <Pic src={i.pics[0]} label={i.name} />
                          {i.name}
                        </div>
                        <button
                          aria-label={"Next " + i.cat}
                          onClick={() => swap(i)}
                        >
                          <ChevronRight />
                        </button>
                      </div>
                    ))}
                    <button onClick={() => setModal("Select pieces")}>
                      <Plus />
                      Choose pieces
                    </button>
                  </section>
                  <div className="result">
                    {demoLook || preview ? (
                      <div className={"portrait " + (demoLook ? "model" : "")}>
                        {preview && <img src={preview} alt="Preview" />}
                      </div>
                    ) : (
                      <div className="flat">
                        {look.map((i) => (
                          <Pic key={i.id} src={i.pics[0]} label={i.name} />
                        ))}
                      </div>
                    )}
                    <div className="row">
                      <button
                        disabled={!look.length || !!busy}
                        className="primary"
                        onClick={() =>
                          run("Creating preview…", () => previewFor(selected))
                        }
                      >
                        <Star />
                        Dress me
                      </button>
                      <button
                        onClick={() => {
                          const a = combos(d.items);
                          setSelected(
                            a[
                              (a.findIndex(
                                (ids) => key(ids) === key(selected),
                              ) +
                                1) %
                                a.length
                            ] || [],
                          );
                        }}
                      >
                        Auto dress
                      </button>
                    </div>
                    <button
                      disabled={!look.length}
                      onClick={() => {
                        if (returned === "Chat")
                          answer(
                            "Use this outfit",
                            "Here’s your selection from Closet Studio.",
                            selected,
                          );
                        else setView("Today");
                      }}
                    >
                      Use this look
                    </button>
                    <button
                      disabled={!look.length}
                      onClick={() => log(selected, today)}
                    >
                      Log outfit
                    </button>
                  </div>
                </div>
              </>
            )}
            {view === "Dashboard" && (
              <Dashboard
                items={d.items}
                worn={d.worn}
                today={today}
                onItem={pick}
                onStudio={studio}
                onLog={() => log([], today)}
                onAdd={add}
                onDay={(value) => {
                  setDay(value);
                  go("Calendar");
                }}
              />
            )}
            {view === "Calendar" && (
              <>
                <div className="split">
                  <h2>
                    {at(day).toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                    })}
                  </h2>
                  <div className="row">
                    {[-1, 1].map((n) => (
                      <button
                        key={n}
                        aria-label={n < 0 ? "Previous month" : "Next month"}
                        onClick={() =>
                          setDay(
                            date(
                              0,
                              new Date(
                                at(day).getFullYear(),
                                at(day).getMonth() + n,
                                1,
                              ),
                            ),
                          )
                        }
                      >
                        {n < 0 ? <ChevronLeft /> : <ChevronRight />}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="calendar">
                  {"SMTWTFS".split("").map((a, i) => (
                    <small key={i}>{a}</small>
                  ))}
                  {Array.from({ length: 42 }, (_, i) => {
                    const first = at(day.slice(0, 8) + "01"),
                      v = date(i - first.getDay(), first),
                      ids =
                        d.worn.find((w) => w.day === v)?.ids ||
                        d.plans[v]?.looks[0],
                      piece = ids && lookup(d.items, ids)[0];
                    return (
                      <button
                        key={v}
                        className={
                          (day === v ? "active " : "") +
                          (v === today ? "now " : "") +
                          (day.slice(0, 7) !== v.slice(0, 7) ? "fade" : "")
                        }
                        onClick={() => setDay(v)}
                      >
                        {+v.slice(-2)}
                        {piece && (
                          <Pic src={piece.pics[0]} label={piece.name} />
                        )}
                      </button>
                    );
                  })}
                </div>
                <h2>{day === today ? "Today" : at(day).toDateString()}</h2>
                {d.worn
                  .filter((a) => a.day === day)
                  .map((a) => (
                    <section key={a.id}>
                      <p>Worn</p>
                      {strip(a.ids)}
                      <div className="row">
                        <button onClick={() => log(a.ids, day, a.id)}>
                          Correct outfit
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Remove this wear?"))
                              save(
                                learn({
                                  ...d,
                                  worn: d.worn.filter((w) => w.id !== a.id),
                                  changes: d.changes + 1,
                                }),
                              );
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </section>
                  ))}
                {day <= today && (
                  <button onClick={() => log([], day)}>
                    <Plus />
                    Log outfit
                  </button>
                )}
                {d.plans[day] ? (
                  <>
                    <p>Suggested · {d.plans[day].summary}</p>
                    {d.plans[day].looks.map((ids) => (
                      <div key={key(ids)}>
                        {strip(ids)}
                        <button onClick={() => studio(ids)}>
                          Open in Studio
                        </button>
                      </div>
                    ))}
                  </>
                ) : (
                  day >= today && (
                    <button
                      disabled={!d.items.length || !!busy}
                      onClick={() =>
                        run("Planning…", () => recommend(day, true))
                      }
                    >
                      Plan this day
                    </button>
                  )
                )}
              </>
            )}
          </div>
        </div>
        {chatView && (
          <div className="bottom">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              {showMenu && (
                <div className="pop">
                  <button type="button" onClick={add}>
                    <Shirt />
                    Add clothing
                  </button>
                  <button type="button" onClick={() => log([], today)}>
                    <Camera />
                    Log a look
                  </button>
                  <button type="button" onClick={() => studio()}>
                    <Layers />
                    Closet Studio
                  </button>
                </div>
              )}
              <button
                type="button"
                className="icon"
                aria-label="More actions"
                onClick={() => setShowMenu(!showMenu)}
              >
                <Plus />
              </button>
              <input
                ref={prompt}
                placeholder="Ask Cher anything…"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button
                aria-label="Send message"
                disabled={!!busy || !text.trim()}
                className="icon send"
              >
                <ArrowUp />
              </button>
            </form>
          </div>
        )}
      </main>
      {(busy || msg) && (
        <button role="status" className="toast" onClick={() => setMsg("")}>
          {msg || busy}
        </button>
      )}
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && modal !== "Add pieces")
              setModal("");
          }}
        >
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label={modal}
            onKeyDown={(e) => {
              if (e.key === "Escape" && modal !== "Add pieces") setModal("");
            }}
          >
            <div className="split">
              <h2>{modal}</h2>
              <button
                autoFocus
                className="icon"
                aria-label="Close"
                onClick={() => {
                  if (
                    modal !== "Add pieces" ||
                    confirm("Discard unsaved photos?")
                  )
                    setModal("");
                }}
              >
                <X />
              </button>
            </div>
            {modal === "Add pieces" && (
              <Sprint
                tag={
                  consent && !demo
                    ? async (p) => ai("tag", {}, [await small(p)])
                    : undefined
                }
                done={(items) =>
                  run("Saving locally…", async () => {
                    const updated = {
                      ...latest.current,
                      items: [...latest.current.items, ...items],
                      changes: latest.current.changes + items.length,
                    };
                    await write(user, updated);
                    latest.current = updated;
                    setData(updated);
                    setCat("All");
                    setFilter("");
                    go("Closet");
                    setMsg("Saved locally. Export a backup in Settings.");
                  })
                }
              />
            )}
            {modal === "Piece" && item && (
              <>
                <div className="large">
                  <Pic src={item.pics[idx]} label={item.name} />
                </div>
                <div className="row">
                  {item.pics.length > 1 &&
                    item.pics.map((_, n) => (
                      <button key={n} onClick={() => setIdx(n)}>
                        View {n + 1}
                      </button>
                    ))}
                </div>
                <p>{count(d, item.id)} wears</p>
                <input
                  aria-label="Name"
                  value={item.name}
                  onChange={(e) => setItem({ ...item, name: e.target.value })}
                />
                <input
                  aria-label="Details"
                  value={item.detail}
                  onChange={(e) => setItem({ ...item, detail: e.target.value })}
                />
                <select
                  value={item.cat}
                  onChange={(e) =>
                    setItem({ ...item, cat: e.target.value as Item["cat"] })
                  }
                >
                  {cats.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    save({
                      items: d.items.map((a) => (a.id === item.id ? item : a)),
                    });
                    setModal("");
                  }}
                >
                  Save details
                </button>
                <button onClick={() => studio(combos(d.items, item)[0])}>
                  Style this piece
                </button>
                <button
                  onClick={() => {
                    if (confirm("Remove this piece and its images?")) {
                      const keep = (a: string[]) =>
                        a.filter((id) => id !== item.id);
                      save({
                        items: d.items.filter((a) => a.id !== item.id),
                        worn: d.worn
                          .map((w) => ({ ...w, ids: keep(w.ids) }))
                          .filter((w) => w.ids.length),
                        favorites: d.favorites.filter(
                          (a) => !a.includes(item.id),
                        ),
                        plans: {},
                        previews: {},
                        notes: d.notes.filter(
                          (n) => n.source !== "Pattern:" + item.id,
                        ),
                      });
                      setSelected(keep(selected));
                      setModal("");
                    }
                  }}
                >
                  Delete piece
                </button>
              </>
            )}
            {modal === "Swap a piece" &&
              look.map((i) => (
                <div key={i.id}>
                  <p>{i.name}</p>
                  <div className="row">
                    {d.items
                      .filter(
                        (a) => a.cat === i.cat && !selected.includes(a.id),
                      )
                      .map((a) => (
                        <button
                          key={a.id}
                          onClick={() => {
                            setSelected(
                              selected.map((x) => (x === i.id ? a.id : x)),
                            );
                            setModal("");
                          }}
                        >
                          {a.name}
                        </button>
                      ))}
                    <button
                      onClick={() => {
                        toggle(i.id);
                        setModal("");
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            {["Select pieces", "Record outfit"].includes(modal) && (
              <>
                {modal === "Record outfit" && (
                  <>
                    <input
                      type="date"
                      value={day}
                      max={today}
                      onChange={(e) => {
                        if (e.target.value) setDay(e.target.value);
                      }}
                    />
                    <p>
                      Choose pieces or identify a photo. Confirm the matches
                      before saving.
                    </p>
                    <CameraInput
                      take={(files) =>
                        run("Matching…", async () => {
                          if (!files[0]) return;
                          const pic = (await canvas(files[0], 1024)).toDataURL(
                              "image/jpeg",
                              0.9,
                            ),
                            ids: string[] = [];
                          for (let i = 0; i < d.items.length; i += 10) {
                            const a = d.items.slice(i, i + 10);
                            const r = await ai(
                              "identify",
                              a.map((i) => i.id),
                              [
                                pic,
                                ...(await Promise.all(
                                  a.map((i) => small(i.pics[0])),
                                )),
                              ],
                            );
                            ids.push(...lookup(a, r.ids).map((i) => i.id));
                          }
                          setSelected([...new Set(ids)]);
                          setMsg("Review the suggested pieces.");
                        })
                      }
                    />
                  </>
                )}
                <div className="grid">
                  {d.items.map((i) => (
                    <button
                      key={i.id}
                      aria-pressed={selected.includes(i.id)}
                      className={selected.includes(i.id) ? "active" : ""}
                      onClick={() => toggle(i.id)}
                    >
                      <div>
                        <Pic src={i.pics[0]} label={i.name} />
                      </div>
                      {i.name}
                    </button>
                  ))}
                </div>
                <button
                  className="primary"
                  disabled={!selected.length}
                  onClick={() =>
                    modal === "Record outfit"
                      ? record(selected, day, edit)
                      : setModal("")
                  }
                >
                  {modal === "Record outfit" ? "Confirm worn" : "Use selection"}
                </button>
              </>
            )}
            {modal === "Settings" && (
              <>
                <p>
                  {demo
                    ? "Local demo · Sample photos, weather and history. AI and connected services are offline."
                    : "Welcome to Cher. Your closet stays in this browser. Export a backup before changing devices."}
                </p>
                <label>
                  First name
                  <input
                    value={d.name}
                    onChange={(e) => save({ name: e.target.value })}
                  />
                </label>
                <div className="row">
                  <button onClick={() => setModal("Memory")}>Memory</button>
                  <button onClick={() => setModal("Photo guide")}>
                    Body photos
                  </button>
                  <button onClick={() => setModal("Connectors")}>
                    Connectors
                  </button>
                  <button onClick={() => save({ dark: !d.dark })}>
                    {d.dark ? "Light" : "Dark"} mode
                  </button>
                </div>
                {demo && (
                  <div className="row">
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "Replace the local demo, including any edits, with a blank closet?",
                          )
                        ) {
                          const blank = initial();
                          blank.name = "My closet";
                          setEmptyDemo(true);
                          save(blank);
                          setSelected([]);
                          go("Closet");
                        }
                      }}
                    >
                      Start empty
                    </button>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "Replace current local data with the sample closet?",
                          )
                        ) {
                          setEmptyDemo(false);
                          save(initial(true));
                          go("Today");
                        }
                      }}
                    >
                      Reset demo
                    </button>
                  </div>
                )}
                <h3>Personal stylist</h3>
                <select
                  value={d.provider}
                  onChange={(e) => {
                    if (
                      consent &&
                      !confirm("Use this provider for future AI requests?")
                    )
                      return;
                    save({ provider: e.target.value as Data["provider"] });
                  }}
                >
                  <option>OpenAI</option>
                  <option>Gemini</option>
                </select>
                <p>
                  Your selected provider receives relevant messages,
                  preferences, event hints and photos through Cher’s server to
                  suggest outfits, identify pieces and generate or verify
                  try-ons. Provider retention rules apply. You can stop future
                  requests here.
                </p>
                <button
                  disabled={demo}
                  onClick={() =>
                    run("Saving…", async () => {
                      await api("consent", { consent: !consent });
                      consented.current = !consent;
                      setConsent(!consent);
                      if (!consent) setModal("Photo guide");
                    })
                  }
                >
                  {consent ? "Revoke consent" : "Allow AI processing"}
                </button>
                {consent && (
                  <button
                    onClick={() => {
                      setModal("");
                      run("Refreshing…", () => recommend(today, true));
                    }}
                  >
                    Refresh daily look
                  </button>
                )}
                <h3>Encrypted backups</h3>
                <p>
                  {d.changes
                    ? d.changes + " wardrobe changes since backup. "
                    : ""}
                  Store your passphrase safely. Cher cannot recover it. A
                  restore replaces this local closet.
                </p>
                <input
                  type="password"
                  placeholder="Passphrase · 12+ characters"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                />
                <div className="row">
                  <button
                    onClick={() =>
                      run("Encrypting…", async () => {
                        const a = document.createElement("a");
                        a.href = URL.createObjectURL(await backup(d, pass));
                        a.download = "Cher-" + today + ".cher";
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
                        save({ backup: Date.now(), changes: 0 });
                        setPass("");
                      })
                    }
                  >
                    <Download />
                    Export
                  </button>
                  <label className="btn">
                    <Upload />
                    Restore
                    <input
                      type="file"
                      accept=".cher"
                      className="sr"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f)
                          run("Checking archive…", async () => {
                            let restored;
                            try {
                              restored = await restore(
                                await f.arrayBuffer(),
                                pass,
                              );
                            } catch {
                              throw Error(
                                "Wrong passphrase or damaged archive. Nothing changed.",
                              );
                            }
                            if (
                              confirm(
                                "Replace this wardrobe with " +
                                  restored.items.length +
                                  " pieces?",
                              )
                            ) {
                              await write(user, restored);
                              location.reload();
                            }
                          });
                      }}
                    />
                  </label>
                </div>
                <button
                  onClick={() =>
                    run("Checking storage…", async () => {
                      const p = await navigator.storage.persist();
                      const a = await navigator.storage.estimate();
                      setMsg(
                        (p ? "Persistent" : "Browser-managed") +
                          " storage · " +
                          Math.round(
                            ((a.quota || 0) - (a.usage || 0)) / 1048576,
                          ) +
                          " MB available",
                      );
                    })
                  }
                >
                  Check device storage
                </button>
                {!demo && (
                  <button
                    onClick={async () => {
                      await api("logout", {});
                      localStorage.removeItem("last");
                      location.replace("/");
                    }}
                  >
                    <LogOut />
                    Sign out
                  </button>
                )}
              </>
            )}
            {modal === "Memory" && (
              <>
                <p>
                  Your instructions take priority over patterns learned from
                  confirmed outfits.
                </p>
                {d.notes.map((n) => (
                  <div key={n.id}>
                    <small>
                      {n.source.startsWith("Pattern:")
                        ? "Inferred from wears"
                        : n.source}
                    </small>
                    <div className="row">
                      <input
                        value={n.text}
                        onChange={(e) =>
                          save({
                            notes: d.notes.map((a) =>
                              a.id === n.id
                                ? { ...a, text: e.target.value, source: "You" }
                                : a,
                            ),
                            ignored: [...d.ignored, n.source],
                          })
                        }
                      />
                      <button
                        aria-label="Forget"
                        onClick={() =>
                          save({
                            ignored: [...d.ignored, n.source],
                            notes: d.notes.filter((a) => a.id !== n.id),
                          })
                        }
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                ))}
                <input
                  placeholder="I prefer warm colors…"
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                />
                <button
                  onClick={() => {
                    note(refInput);
                    setRefInput("");
                  }}
                >
                  Add note
                </button>
              </>
            )}
            {modal === "Photo guide" && (
              <>
                <p>
                  Express setup needs only the front. Use even light, fitted
                  clothes and a plain wall. Keep your head and shoes visible in
                  full-body shots.
                </p>
                <div className="row">
                  {["Front", "45°", "Side", "Back", "Face"].map((a, i) => (
                    <button
                      key={a}
                      className={angle === i ? "active" : ""}
                      onClick={() => setAngle(i)}
                    >
                      {a}
                      {d.refs[i] ? " ✓" : ""}
                    </button>
                  ))}
                </div>
                {d.refs[angle] && (
                  <img
                    className="bodyref"
                    alt="Reference"
                    src={d.refs[angle]}
                  />
                )}
                <CameraInput
                  body
                  take={(files) =>
                    run("Saving photo…", async () => {
                      if (!files.length) return;
                      const refs = Array.from(
                        { length: 5 },
                        (_, i) => d.refs[i] || "",
                      );
                      refs[angle] = (await canvas(files[0])).toDataURL(
                        "image/jpeg",
                        0.95,
                      );
                      save({ refs, previews: {}, changes: d.changes + 1 });
                      setMsg("Reference updated. Remember to back up.");
                    })
                  }
                />
                {d.refs[angle] && (
                  <button
                    onClick={() =>
                      save({
                        refs: d.refs.map((a, i) => (i === angle ? "" : a)),
                        previews: {},
                      })
                    }
                  >
                    Remove photo
                  </button>
                )}
                <button
                  className="primary"
                  onClick={() => {
                    setModal("");
                    if (!d.items.length) add();
                    else if (consent && d.refs[0] && selected.length)
                      run("Creating preview…", () => previewFor(selected));
                  }}
                >
                  Done
                </button>
              </>
            )}
            {modal === "Connectors" && (
              <>
                <h3>Local forecast</h3>
                <input
                  value={d.city}
                  placeholder="Enter your city"
                  onChange={(e) => save({ city: e.target.value, geo: false })}
                />
                <button onClick={() => save({ geo: !d.geo })}>
                  {d.geo ? "Stop using location" : "Use device location"}
                </button>
                <p>
                  City or approximate coordinates go to{" "}
                  <a
                    href="https://open-meteo.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open-Meteo
                  </a>{" "}
                  for forecasts. {demo ? "Demo weather is simulated." : ""}
                </p>
                <h3>Google</h3>
                <p>{access}</p>
                <p>
                  Read events on your primary calendar. Gmail requires mailbox
                  read permission. Cher only searches when an upcoming event
                  needs dress details. Google connections expire and may need
                  reconnecting.
                </p>
                {["calendar", "gmail"].map((k) => (
                  <button
                    key={k}
                    disabled={demo || (k === "gmail" && !s.gmail)}
                    onClick={() =>
                      run("Connecting…", async () =>
                        location.assign((await api("login", { kind: k })).url),
                      )
                    }
                  >
                    Connect{" "}
                    {k === "calendar"
                      ? "Google Calendar"
                      : s.gmail
                        ? "Gmail"
                        : "Gmail · unavailable"}
                  </button>
                ))}
                {!demo && (
                  <button
                    onClick={() =>
                      run("Disconnecting…", async () => {
                        await api("disconnect", {});
                        setAccess("Disconnected");
                      })
                    }
                  >
                    Disconnect Google services
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
