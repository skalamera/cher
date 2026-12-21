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
  deviceCity,
  lookup,
  relevant,
  bounds,
  requestedDay,
  hypotheticalWear,
  sentenceStop,
  recordStatement,
  needsContext,
  rememberable,
  wornLookupDay,
  chatHistory,
  replyExternal,
} from "../lib/client";
import { profileReply } from "../lib/profile";
import { Weather } from "./weather";
import { Pic } from "./pic";
import { Copy } from "lucide-react";
import {
  SettingsFrame,
  ProviderKeys,
  isSettings,
  type KeyStatus,
} from "./settings";
import { RecentChats } from "./recent-chats";
import { Dashboard } from "./dashboard";
import { Sprint, CameraInput, canvas, small } from "./capture";
import { FirstRun } from "./onboarding";
type Session = KeyStatus & {
  demo?: boolean;
  providers?: string[];
  member?: { id: string; consent: boolean };
  gmail?: boolean;
  chatEnabled?: boolean;
  tagEnabled?: boolean;
  tryOnProvider?: Data["provider"] | null;
};
function Star() {
  return (
    <svg className="star" viewBox="0 0 32 32" fill="currentColor" aria-hidden>
      <path d="M16 0Q17 15 32 16Q17 17 16 32Q15 17 0 16Q15 15 16 0" />
    </svg>
  );
}
function TryOnLoading({ busy }: { busy: string }) {
  const label = busy.startsWith("Trying ")
    ? busy
    : "Generating your full-body try-on…";
  return (
    <div className="try-on-loading" role="status" aria-label={label}>
      <video autoPlay loop muted playsInline aria-hidden="true">
        <source src="/try-on_animation.mp4" type="video/mp4" />
      </video>
      <span>{label}</span>
    </div>
  );
}
function Brand({ dark = true, mobile = false }) {
  return (
    <img
      className={mobile ? "mobile clad-logo" : "clad-logo"}
      src={dark ? "/clad-white.png" : "/clad-black.png"}
      alt="Clad"
      width={mobile ? 78 : 112}
      height={mobile ? 52 : 75}
    />
  );
}
export default function Home() {
  const [session, setSession] = useState<Session>(),
    [data, setData] = useState<Data>(),
    [loginError, setLoginError] = useState(""),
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
        const reason = new URLSearchParams(location.search).get("signin");
        if (reason)
          setLoginError(
            reason === "cancelled"
              ? "Sign-in cancelled. You can try again."
              : reason === "expired"
                ? "Sign-in expired. Please try again."
                : "Couldn’t verify your account. Check the OAuth client configuration.",
          );
        const user = s.demo
          ? "demo"
          : s.member?.id || (s.offline && localStorage.last);
        if (user) {
          const d = await read(user);
          if (!d && s.offline) throw Error("Reconnect to open Clad.");
          localStorage.last = user;
          const ready = d ? { ...d } : initial(s.demo);
          // Older closets stored the original light default without a preference marker.
          if (!ready.themeVersion) {
            ready.dark = true;
            ready.themeVersion = 1;
          }
          if (!d || !d.themeVersion) await write(user, ready);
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
    <div className="auth dark">
      <Brand />
      {error ||
        (!session ? (
          "Opening your closet…"
        ) : (
          <>
            <h1>Your closet, styled by Cher</h1>
            <p>Sign in with Google to open your local closet.</p>
            {loginError && <p role="alert">{loginError}</p>}
            {!session.providers?.length && (
              <small>Sign-in is awaiting provider setup.</small>
            )}
            {session.providers?.map((n) => (
              <button
                key={n}
                onClick={async () => {
                  try {
                    location.assign(
                      (
                        await api("login", {
                          kind: n.toLowerCase(),
                        })
                      ).url,
                    );
                  } catch {
                    setLoginError(
                      "Sign-in requires a configured Google OAuth client.",
                    );
                  }
                }}
                aria-label={"Continue with " + n}
                className={n === "Google" ? "google-signin" : undefined}
              >
                {n === "Google" ? (
                  <img src="/sign-in-with-google.svg" alt="" />
                ) : (
                  "Continue with " + n
                )}
              </button>
            ))}
          </>
        ))}
    </div>
  );
}
function Closet({ s: initialSession, start }: { s: Session; start: Data }) {
  const [s, setSession] = useState(initialSession);
  const demo = !!s.demo,
    user = demo ? "demo" : s.member?.id || localStorage.last;
  const [d, setData] = useState(start),
    latest = useRef(d),
    [view, setView] = useState("Today"),
    [routeKey, setRouteKey] = useState(0),
    [side, setSide] = useState(true),
    [drawer, setDrawer] = useState(false),
    [savingSprint, setSavingSprint] = useState(false),
    [modal, setModal] = useState(""),
    [text, setText] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(""),
    [approvedImages, setApprovedImages] = useState(s.tryOnProvider ?? null),
    [imageChoice, setImageChoice] = useState<Data["provider"]>(
      s.tryOnProvider ?? "Gemini",
    ),
    [demoChat, setDemoChat] = useState(!!s.chatEnabled),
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
    [variantColor, setVariantColor] = useState(""),
    [variantOpen, setVariantOpen] = useState(false),
    [idx, setIdx] = useState(0),
    [pass, setPass] = useState(""),
    [access, setAccess] = useState(""),
    [findingCity, setFindingCity] = useState(false),
    [calendarConnected, setCalendarConnected] = useState(false),
    [angle, setAngle] = useState(0),
    [refInput, setRefInput] = useState(""),
    [showMenu, setShowMenu] = useState(false),
    [returned, setReturned] = useState("Today");
  useEffect(() => {
    if (modal) setDrawer(false);
    if (modal === "Models" && approvedImages) setImageChoice(approvedImages);
  }, [modal]);
  const navigation = useRef<{ view: string; chat: string }[]>([]),
    main = useRef<HTMLDivElement>(null),
    prompt = useRef<HTMLInputElement>(null),
    running = useRef(false);
  useEffect(() => {
    window.history.pushState({ cladNavigation: true, root: true }, "");
    const onPopState = () => {
      if (modal || drawer) {
        setModal("");
        setDrawer(false);
        setRouteKey((k) => k + 1);
        return;
      }
      const previous = navigation.current.pop();
      if (!previous) {
        window.history.pushState({ cladNavigation: true, root: true }, "");
        return;
      }
      setRouteKey((k) => k + 1);
      setView(previous.view);
      setChat(previous.chat);
      setMsg("");
      setShowMenu(false);
      main.current?.scrollTo(0, 0);
      if (previous.view === "Today")
        setSelected(latest.current.plans[date()]?.looks[0] || []);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [modal, drawer, routeKey]);
  const plan = d.plans[today],
    current = d.chats.find((a) => a.id === chat),
    look = lookup(d.items, selected),
    fav = d.favorites.some((a) => key(a) === key(selected)),
    logged = d.worn.some(
      (a) => a.day === today && key(a.ids) === key(selected),
    );
  const imageProvider = demo
    ? approvedImages
    : consent
      ? (d.tryOnModel ?? "Gemini")
      : null;
  const previewKey = (ids: string[]) => imageProvider + ":" + key(ids);
  const tryOnBusy = /preview|try-on/i.test(busy);
  const demoLook = demo && key(selected) === "0|1|2|3" && !d.refs[0],
    cached = imageProvider ? d.previews[previewKey(selected)] : undefined,
    preview = typeof cached === "string" ? cached : cached?.image,
    warning = typeof cached === "object" ? cached.warning : undefined;
  const save = useCallback(
    (patch: Partial<Data>, clearDraft = false) => {
      const nd = { ...latest.current, ...patch };
      latest.current = nd;
      setData(nd);
      write(user, nd, clearDraft).catch(() =>
        setMsg("Local save failed. Export a backup now and check storage."),
      );
    },
    [user],
  );
  const [firstRun, setFirstRun] = useState(
    !start.name ||
      (start.onboardingProgress !== undefined && start.onboardingProgress < 7),
  );
  function go(v: string) {
    const current = { view: view === "Studio" ? returned : view, chat };
    navigation.current.push(current);
    window.history.pushState({ cladNavigation: true }, "");
    setRouteKey((k) => k + 1);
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
    setVariantOpen(false);
    setModal("Piece");
  }
  function createColorVariant() {
    if (!item || !variantColor.trim()) return;
    const source = item;
    const color = variantColor.trim();
    if (demo) {
      setMsg(
        "Color image generation is unavailable in the demo closet. Open your signed-in closet to use your AI settings.",
      );
      return;
    }
    if (!imageProvider || !consented.current) {
      setMsg(
        "Enable AI processing and virtual try-on in Settings → Models to generate a color variant.",
      );
      return;
    }
    run("Generating " + color + " variant…", async () => {
      const result = await ai(
        "recolor",
        {
          color,
          item: source.name,
          instruction:
            "Change the item color to " +
            color +
            ". Preserve all other details exactly.",
        },
        [await small(source.pics[0])],
      );
      if (typeof result.image !== "string")
        throw Error("The color variant could not be generated.");
      const variant: Item = {
        ...source,
        id: uid(),
        name: source.name.replace(/\s*[·-]\s*[^·-]+$/, "") + " · " + color,
        detail:
          "Color: " + color + (source.detail ? " · " + source.detail : ""),
        fingerprint: "",
        sourceHash: undefined,
        pics: [result.image],
      };
      const updated = {
        ...latest.current,
        items: [...latest.current.items, variant],
        changes: latest.current.changes + 1,
      };
      await write(user, updated);
      latest.current = updated;
      setData(updated);
      setItem(variant);
      setIdx(0);
      setVariantColor("");
      setVariantOpen(false);
      setModal("Piece");
      setMsg("Generated and saved " + color + " variant.");
    });
  }
  function run(label: string, job: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setMsg("");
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
          ? "Live AI requires a configured local sign-in. This demo uses local suggestions."
          : "Enable AI in Settings → Models first.",
      );
    return api("ai", {
      provider:
        task === "render" || task === "judge"
          ? (latest.current.tryOnModel ?? "Gemini")
          : latest.current.provider,
      task,
      context: JSON.stringify(ctx),
      images,
    });
  };
  async function previewFor(ids: string[], retry = false) {
    if (!ids.length) return;
    if (!imageProvider) {
      setModal("Models");
      setMsg(
        demo
          ? "Enable virtual try-on in Settings → Models first."
          : "Enable AI processing in Settings → Models first.",
      );
      return;
    }
    const state = latest.current;
    if (!state.refs[0]) {
      setAngle(0);
      setModal("Profile");
      return;
    }
    const cacheKey = previewKey(ids);
    const previous = state.previews[cacheKey];
    if (previous && !retry) return;
    const backup = imageProvider === "Gemini" ? "OpenAI" : "Gemini";
    const backupName = backup === "OpenAI" ? "OpenAI Sunburst" : "Gemini";
    let switched = false;
    const generate: AI = async (task, ctx, images) => {
      const request = (fallback?: "auto" | "continue") => {
        if (!demo && !consented.current) throw Error("AI processing is off.");
        return api("ai", {
          provider: imageProvider,
          task,
          context: JSON.stringify(ctx),
          images,
          fallback,
        });
      };
      if (switched) return request("continue");
      const result = await request(
        state.tryOnFallback === false ? undefined : "auto",
      );
      if (result.retryWith !== backup) return result;
      switched = true;
      setBusy("Trying " + backupName + " for this try-on…");
      return request("continue");
    };
    const image = await renderLook(
      state,
      ids,
      generate,
      small,
      typeof previous === "object" ? previous.warning : "",
    );
    if (
      (demo || consented.current) &&
      latest.current.refs === state.refs &&
      latest.current.items === state.items
    )
      save({ previews: { ...latest.current.previews, [cacheKey]: image } });
    if (switched) setMsg("Try-on completed with help from " + backupName + ".");
  }
  const reviewNote = warning && (
    <div className="preview-note" role="status">
      <strong>Check this preview</strong>
      <p>{warning}</p>
      {view === "Today" && (
        <button
          disabled={!!busy}
          onClick={() =>
            run("Creating preview…", () => previewFor(selected, true))
          }
        >
          <RefreshCw />
          Try again
        </button>
      )}
    </div>
  );
  async function recommend(which: string, force = false) {
    const state = latest.current;
    if (!state.items.length || (!force && state.plans[which])) return;
    const ctx = await context(state, which, demo);
    if (
      state.geo &&
      latest.current.geo &&
      ctx.place &&
      ctx.place !== state.weatherCity
    )
      save({ weatherCity: ctx.place });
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
      setBusy("Generating full-body try-on…");
      if (state.refs[0] && imageProvider) await previewFor(looks[0]);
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
        (latest.current.onboardingProgress ?? 7) >= 7 &&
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
      !firstRun &&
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
  }, [firstRun, consent, today, d.items.length, d.name, plan, busy]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(""), 6000);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    if (modal !== "General") setPass("");
    if (modal === "Connectors" && !demo)
      api("events", bounds(today))
        .then((r) => {
          setCalendarConnected(!!r.connected);
          setAccess(
            (r.connected ? "Calendar connected" : "Calendar disconnected") +
              (r.mail ? " · Gmail connected" : ""),
          );
        })
        .catch((e) => {
          setCalendarConnected(false);
          setAccess(
            e.message ||
              "Couldn’t check Google Calendar. Reconnect to try again.",
          );
        });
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
  function updateChats(chats: Data["chats"], onSaved?: () => void) {
    run("Saving chats…", async () => {
      const previous = latest.current;
      const next = { ...previous, chats };
      await write(user, next);
      if (latest.current === previous) {
        latest.current = next;
        setData(next);
      } else {
        // Preserve unrelated edits made while IndexedDB was writing.
        save({ chats });
      }
      onSaved?.();
    });
  }
  function removeChats(target?: Data["chats"][number]) {
    if (running.current) return;
    const question = target
      ? "Delete “" + target.title + "” from this device?"
      : "Clear all chats from this device?";
    if (
      !confirm(
        question +
          " Your closet, outfit history and saved memories will stay. This can’t be undone.",
      )
    )
      return;
    updateChats(
      target ? latest.current.chats.filter((c) => c.id !== target.id) : [],
      () => {
        if (chat && (!target || target.id === chat)) {
          setChat("");
          if (view === "Chat") {
            setSelected([]);
            setText("");
          }
        }
      },
    );
  }
  function answer(
    q: string,
    response: string,
    ids?: string[],
    localOnly = false,
    external = false,
  ) {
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
        { user: true, text: q, localOnly },
        { user: false, text: response, ids, localOnly, external },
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
    let dayQ = requestedDay(q);
    if (/what (did i wear|was i wearing)/i.test(q)) {
      dayQ = wornLookupDay(q);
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
    const localReply = profileReply(d, q, !!current?.messages.length);
    if (localReply) {
      answer(q, localReply, undefined, true);
      return;
    }
    if (demo ? !demoChat : !consent) {
      const wardrobeRequest =
        /\b(?:wear|wore|outfits?|looks?|style|pair|match|dress|suggest|goes with|go with|clothes|wardrobe|closet)\b/i.test(
          q,
        ) ||
        d.items.some(
          (i) => i.name && q.toLowerCase().includes(i.name.toLowerCase()),
        );
      if (!wardrobeRequest) {
        answer(
          q,
          "I can suggest an outfit or check what you wore." +
            (demo && !s.gemini
              ? " I’m in local mode right now."
              : " For a full conversation, enable " +
                (demo ? "Gemini chat" : "AI processing") +
                " in Settings under Models."),
        );
        return;
      }
      if (!d.items.length) {
        answer(q, "Add your first piece in Closet to get started.");
        return;
      }
      // Record inputs track only the factual "I wore" part of each sentence,
      // so a hypothetical "what if she wore flats tomorrow?" ahead of "I
      // wore boots Friday." or a trailing "..., what if I wore flats
      // tomorrow?" cannot leak its date or items into the record. The
      // shared stop keeps a decimal size ("8.5") inside its sentence.
      const statements = q
        .split(sentenceStop)
        .map(recordStatement)
        .filter(Boolean)
        .join(". ");
      const recordText = statements || q;
      const words = recordText
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 2);
      // A hypothetical "suppose/if/say I wore boots, which dress fits?" asks
      // for a suggestion; only a real statement (a literal "I wore" ahead of
      // any opener) opens Record outfit.
      if (statements && !hypotheticalWear(q)) {
        const exact = d.items.filter((i) =>
          words.some((w) => i.name.toLowerCase().split(/\W+/).includes(w)),
        );
        log(exact.length ? exact.map((i) => i.id) : [], requestedDay(recordText));
        return;
      }

      // Ranked only for the suggestion reply; the Record path above never
      // reads these.
      const pin = relevant(d, q)[0],
        ids = combos(d.items, pin)[0];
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
      const ctx =
        needsContext(q)
          ? await context(d, dayQ, demo)
          : { weather: "", events: [] };
      const history = chatHistory(current?.messages);
      const r = await style(
        d,
        q,
        dayQ,
        demo
          ? (task, context) =>
              api("ai", {
                provider: "Gemini",
                task,
                context: JSON.stringify(context),
                images: [],
              })
          : ai,
        ctx,
        selected,
        history.map((m) => m.text),
      );
      if (rememberable(q, r.memory, ctx, history)) note(r.memory, "Chat");
      answer(q, r.text, r.looks[0], false, replyExternal(ctx, history));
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
  const add = () => {
    setMsg("");
    setModal("Add pieces");
  };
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
  if (firstRun)
    return (
      <FirstRun
        data={d}
        dark={d.dark}
        save={save}
        aiAllowed={consent}
        connectCalendar={async () => {
          save({ onboardingProgress: 5 });
          await write(user, latest.current);
          location.assign((await api("login", { kind: "calendar" })).url);
        }}
        verifyCalendar={async () =>
          !!(await api("events", bounds(today))).connected
        }
        setAI={async (enabled) => {
          await api("consent", { consent: enabled });
          consented.current = enabled;
          setConsent(enabled);
        }}
        finish={(addPieces) => {
          save({ onboardingProgress: 7 });
          setFirstRun(false);
          if (addPieces) setModal("Add pieces");
        }}
      />
    );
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
      <aside inert={!!modal}>
        <header>
          <Brand dark={d.dark} />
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
          Ask Cher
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
        <RecentChats
          chats={d.chats}
          active={view === "Chat" ? chat : ""}
          busy={!!busy}
          open={(c) => {
            go("Chat");
            setChat(c.id);
            setSelected(c.messages.at(-1)?.ids || []);
          }}
          rename={(id, title) =>
            updateChats(
              latest.current.chats.map((c) =>
                c.id === id ? { ...c, title } : c,
              ),
            )
          }
          remove={removeChats}
        />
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
        <button className="profile" onClick={() => setModal("Profile")}>
          <span>{d.name[0]?.toUpperCase() || "C"}</span>
          <div>
            {d.name || "Profile"}
            <small>{demo ? "Demo closet" : d.provider}</small>
          </div>
          <Ellipsis />
        </button>
      </aside>
      <main inert={!!modal}>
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
                : view === "Chat"
                  ? "Ask Cher"
                  : view}
          </span>
          <Brand dark={d.dark} mobile />
          <Weather
            geo={d.geo}
            city={d.city.trim()}
            demo={demo}
            open={() => setModal("Connectors")}
          />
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
                        ) : tryOnBusy ? (
                          <TryOnLoading busy={busy} />
                        ) : (
                          (!demoLook || imageProvider) && (
                            <button
                              className="primary portrait-try-on"
                              disabled={!!busy}
                              onClick={() =>
                                run("Creating preview…", () =>
                                  previewFor(selected),
                                )
                              }
                            >
                              <Star />
                              Try on
                            </button>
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
                      </div>
                    </div>
                    {reviewNote}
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
                    <div className="stylist-intro">
                      <h1>Ask Cher</h1>
                      <p>Your personal digital stylist</p>
                    </div>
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
                    {tryOnBusy ? (
                      <TryOnLoading busy={busy} />
                    ) : demoLook || preview ? (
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
                    {reviewNote}
                    <div className="row">
                      <button
                        disabled={!look.length || !!busy}
                        className="primary"
                        onClick={() =>
                          run("Creating preview…", () =>
                            previewFor(selected, !!warning),
                          )
                        }
                      >
                        <Star />
                        {warning ? "Try again" : "Dress me"}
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
      {(msg || (busy && !tryOnBusy)) && (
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
            className={isSettings(modal) ? "dialog settings-dialog" : "dialog"}
            role="dialog"
            aria-modal="true"
            aria-label={modal}
            onKeyDown={(e) => {
              if (e.key === "Escape" && modal !== "Add pieces") setModal("");
            }}
          >
            <SettingsFrame page={modal} onPage={setModal}>
              {!isSettings(modal) && (
                <div className="split">
                  <h2>{modal}</h2>
                  <button
                    autoFocus
                    className="icon"
                    aria-label="Close"
                    disabled={
                      modal === "Add pieces" && (!!busy || savingSprint)
                    }
                    onClick={() => setModal("")}
                  >
                    <X />
                  </button>
                </div>
              )}
              {modal === "Add pieces" && (
                <Sprint
                  lockClose={setSavingSprint}
                  user={user}
                  closet={d.items}
                  busy={!!busy}
                  close={() => setModal("")}
                  available={!!s.gemini && (demo || consent)}
                  enable={async (consent) => {
                    const result = await api("sprint-consent", { consent });
                    setSession((old) => ({ ...old, ...result }));
                  }}
                  tag={
                    s.tagEnabled && s.gemini && (demo || consent)
                      ? async (pic) =>
                          api("ai", {
                            provider: "Gemini",
                            task: "tag",
                            context: "{}",
                            images: [await small(pic)],
                          })
                      : undefined
                  }
                  done={(items, clearSprint) =>
                    run("Saving locally…", async () => {
                      const updated = {
                        ...latest.current,
                        items: [...latest.current.items, ...items],
                        changes: latest.current.changes + items.length,
                      };
                      await write(user, updated, clearSprint);
                      latest.current = updated;
                      setData(updated);
                      setCat("All");
                      setFilter("");
                      go("Closet");
                      setMsg(
                        "Saved locally. Export a backup in Settings → General.",
                      );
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
                    onChange={(e) =>
                      setItem({ ...item, detail: e.target.value })
                    }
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
                  <div className="row">
                    <label className="btn">
                      Replace photo
                      <input
                        className="sr"
                        aria-label="Replace item photo"
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const photo = (await canvas(file)).toDataURL(
                              "image/webp",
                              0.97,
                            );
                            setItem({
                              ...item,
                              pics: [photo, ...item.pics.slice(1)],
                              fingerprint: "",
                              sourceHash: "",
                            });
                            setIdx(0);
                          } catch {
                            setMsg(
                              "Couldn’t open that photo. Try a JPEG or PNG.",
                            );
                          }
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      className="primary"
                      onClick={() => {
                        save({
                          items: d.items.map((a) =>
                            a.id === item.id ? item : a,
                          ),
                        });
                        setModal("");
                      }}
                    >
                      Save details
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      setVariantColor("");
                      setVariantOpen((open) => !open);
                    }}
                    aria-expanded={variantOpen}
                  >
                    <Copy />{" "}
                    {variantOpen
                      ? "Close color options"
                      : "Duplicate in another color"}
                  </button>
                  {variantOpen && (
                    <div className="color-variant">
                      <p>
                        Choose a color. Clad will make a separate closet item
                        with the same shape and details in that color.
                      </p>
                      <label htmlFor="variant-color">New color</label>
                      <input
                        id="variant-color"
                        autoFocus
                        value={variantColor}
                        onChange={(e) => setVariantColor(e.target.value)}
                        placeholder="e.g. forest green"
                      />
                      <div
                        className="color-swatches"
                        aria-label="Suggested colors"
                      >
                        {[
                          "Black",
                          "White",
                          "Navy",
                          "Red",
                          "Forest green",
                          "Camel",
                          "Pink",
                        ].map((color) => (
                          <button
                            key={color}
                            type="button"
                            aria-pressed={
                              variantColor.toLowerCase() === color.toLowerCase()
                            }
                            onClick={() => setVariantColor(color)}
                          >
                            {color}
                          </button>
                        ))}
                      </div>
                      {demo ? (
                        <small>
                          Live image generation is unavailable in the demo
                          closet. Open your signed-in closet to use your AI
                          settings.
                        </small>
                      ) : !imageProvider ? (
                        <small>
                          Enable AI processing and a virtual try-on model in
                          Settings → Models first.
                        </small>
                      ) : null}
                      <button
                        className="primary"
                        disabled={
                          !variantColor.trim() ||
                          !!busy ||
                          !imageProvider ||
                          demo
                        }
                        onClick={createColorVariant}
                      >
                        Generate color variant
                      </button>
                    </div>
                  )}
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
                            const pic = (
                                await canvas(files[0], 1024)
                              ).toDataURL("image/jpeg", 0.9),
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
                    {modal === "Record outfit"
                      ? "Confirm worn"
                      : "Use selection"}
                  </button>
                </>
              )}
              {modal === "Models" && (
                <>
                  <h3>Chat</h3>
                  {demo ? (
                    <>
                      <p>
                        {s.gemini
                          ? "Gemini chat sends your messages, recent conversation, relevant wardrobe details and preferences to Google. Chat does not send photos. API charges may apply."
                          : "Add a Gemini key below to enable chat."}
                      </p>
                      {s.gemini && (
                        <button
                          onClick={() =>
                            run("Saving…", async () => {
                              const result = await api("consent", {
                                consent: !demoChat,
                              });
                              setDemoChat(result.chatEnabled);
                            })
                          }
                        >
                          {demoChat
                            ? "Disable Gemini chat"
                            : "Enable Gemini chat"}
                        </button>
                      )}
                      <h3>Virtual try-on</h3>
                      <select
                        aria-label="Try-on provider"
                        value={imageChoice}
                        disabled={!!busy}
                        onChange={(event) =>
                          setImageChoice(event.target.value as Data["provider"])
                        }
                      >
                        <option value="Gemini">Gemini · Nano Banana 3</option>
                        <option value="OpenAI">OpenAI · Sunburst</option>
                      </select>
                      <p>
                        {approvedImages
                          ? "Active provider — " + approvedImages + ". "
                          : ""}
                        Clad sends body photos and selected pieces to your
                        preferred provider first for generation and review. API
                        charges may apply.
                      </p>
                      {!(imageChoice === "Gemini" ? s.gemini : s.openai) ? (
                        <p>
                          Add your {imageChoice} key below to enable try-ons.
                        </p>
                      ) : (
                        approvedImages !== imageChoice && (
                          <button
                            disabled={!!busy}
                            onClick={() =>
                              run("Saving…", async () => {
                                const result = await api("try-on-consent", {
                                  consent: true,
                                  provider: imageChoice,
                                });
                                setApprovedImages(result.tryOnProvider);
                                if (!d.refs[0]) {
                                  setAngle(0);
                                  setModal("Profile");
                                }
                              })
                            }
                          >
                            Enable {imageChoice} try-on
                          </button>
                        )
                      )}
                      {approvedImages && (
                        <button
                          disabled={!!busy}
                          onClick={() =>
                            run("Saving…", async () => {
                              await api("try-on-consent", { consent: false });
                              setApprovedImages(null);
                            })
                          }
                        >
                          Disable {approvedImages} try-on
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <select
                        aria-label="Chat provider"
                        value={d.provider}
                        onChange={(e) => {
                          if (
                            consent &&
                            !confirm(
                              "Use this provider for future AI requests?",
                            )
                          )
                            return;
                          save({
                            provider: e.target.value as Data["provider"],
                            tryOnModel: d.tryOnModel ?? "Gemini",
                          });
                        }}
                      >
                        <option>OpenAI</option>
                        <option>Gemini</option>
                      </select>
                      <h3>Virtual try-on</h3>
                      <select
                        aria-label="Try-on provider"
                        disabled={!!busy}
                        value={d.tryOnModel ?? "Gemini"}
                        onChange={(event) => {
                          const provider = event.target
                            .value as Data["provider"];
                          if (
                            !consent ||
                            confirm(
                              "Use " + provider + " first for future try-ons?",
                            )
                          )
                            save({ tryOnModel: provider });
                        }}
                      >
                        <option value="Gemini" disabled={!s.gemini}>
                          Gemini · Nano Banana 3
                        </option>
                        <option value="OpenAI" disabled={!s.openai}>
                          OpenAI · Sunburst
                        </option>
                      </select>
                      <h3>AI processing</h3>
                      <p>
                        Your selected providers receive relevant messages,
                        preferences, event hints and photos through Clad’s
                        server to suggest outfits, identify pieces and generate
                        or verify try-ons. Provider retention rules apply. You
                        can stop future requests here.
                      </p>
                      <button
                        disabled={demo}
                        onClick={() =>
                          run("Saving…", async () => {
                            await api("consent", { consent: !consent });
                            consented.current = !consent;
                            setConsent(!consent);
                            if (!consent) setModal("Profile");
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
                    </>
                  )}
                  <h3>Try-on fallback</h3>
                  <p>
                    If your preferred provider fails, Clad can send your photos
                    to the other provider for this try-on. The backup requires
                    API access and may incur charges.
                  </p>
                  <button
                    disabled={!!busy}
                    aria-pressed={d.tryOnFallback !== false}
                    onClick={() =>
                      save({ tryOnFallback: d.tryOnFallback === false })
                    }
                  >
                    Automatic fallback{" "}
                    {d.tryOnFallback === false ? "off" : "on"}
                  </button>
                  <ProviderKeys
                    status={s}
                    updated={(next) => {
                      setSession({ ...s, ...next });
                      if (!next.gemini) setDemoChat(false);
                      if (
                        (approvedImages === "Gemini" && !next.gemini) ||
                        (approvedImages === "OpenAI" && !next.openai)
                      )
                        setApprovedImages(null);
                    }}
                  />
                </>
              )}
              {modal === "General" && (
                <>
                  <h3>Appearance</h3>
                  <button onClick={() => save({ dark: !d.dark })}>
                    {d.dark ? "Light" : "Dark"} mode
                  </button>
                  <h3>Chat history</h3>
                  <button
                    disabled={!!busy || !d.chats.length}
                    onClick={() => removeChats()}
                  >
                    <Trash2 /> Clear all chats
                  </button>
                  <h3>Encrypted backups</h3>
                  <p>
                    {d.changes
                      ? d.changes + " wardrobe changes since backup. "
                      : ""}
                    Store your passphrase safely. Clad cannot recover it. A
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
                          a.download = "Clad-" + today + ".clad";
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
                        accept=".clad,.cher"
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
                                    " pieces and discard any unfinished Sprint?",
                                )
                              ) {
                                await write(user, restored, true);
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
                  {demo && (
                    <>
                      <h3>Demo closet</h3>
                      <p>
                        Both options replace this browser’s closet, history and
                        unfinished Sprint. Export a backup first.
                      </p>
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
                              save(blank, true);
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
                              save(initial(true), true);
                              go("Today");
                            }
                          }}
                        >
                          Reset demo
                        </button>
                      </div>
                    </>
                  )}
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
                                  ? {
                                      ...a,
                                      text: e.target.value,
                                      source: "You",
                                    }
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
              {(modal === "Profile" || modal === "Settings") && (
                <>
                  <h3>Personal details</h3>
                  <label>
                    First name
                    <input
                      autoComplete="given-name"
                      value={d.name}
                      onChange={(e) => save({ name: e.target.value })}
                    />
                  </label>
                  <div className="profile-fields">
                    <label>
                      Gender
                      <input
                        maxLength={80}
                        placeholder="Optional"
                        value={d.gender ?? ""}
                        onChange={(e) => save({ gender: e.target.value })}
                      />
                    </label>
                    <label>
                      Age
                      <input
                        inputMode="numeric"
                        maxLength={3}
                        placeholder="—"
                        value={d.age ?? ""}
                        onChange={(e) => {
                          if (/^\d{0,3}$/.test(e.target.value))
                            save({ age: e.target.value });
                        }}
                      />
                    </label>
                  </div>
                  <small>
                    Age and gender are optional and stay in your local profile
                    and encrypted backups.
                  </small>
                  <h3>Body photos</h3>
                  <p>
                    Express setup needs only the front. Use even light, fitted
                    clothes and a plain wall. Keep your head and shoes visible
                    in full-body shots.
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
                      else if (!demo && consent && d.refs[0] && selected.length)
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
                  {d.geo ? (
                    <p role="status">
                      {findingCity ? (
                        "Finding your city…"
                      ) : d.weatherCity ? (
                        <>
                          Using device location ·{" "}
                          <strong>{d.weatherCity}</strong>
                        </>
                      ) : (
                        "City unavailable. Check location access or enter a city manually."
                      )}
                    </p>
                  ) : (
                    <input
                      aria-label="Weather city"
                      value={d.city}
                      placeholder="Enter your city"
                      onChange={(e) => save({ city: e.target.value })}
                    />
                  )}
                  <button
                    disabled={findingCity && !d.geo}
                    onClick={async () => {
                      if (d.geo) {
                        save({ geo: false });
                        return;
                      }
                      setFindingCity(true);
                      save({ geo: true, weatherCity: "" });
                      const place = await deviceCity();
                      if (latest.current.geo) save({ weatherCity: place });
                      setFindingCity(false);
                    }}
                  >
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
                    for forecasts. Device coordinates are rounded before city
                    lookup. City lookup by{" "}
                    <a
                      href="https://www.bigdatacloud.com/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      BigDataCloud
                    </a>
                    .
                    {demo
                      ? " Demo outfit suggestions use simulated weather. Choose a location for live header conditions."
                      : ""}
                  </p>
                  <h3>Google</h3>
                  {demo && (
                    <p>
                      Calendar and email connections are unavailable in the
                      local demo.
                    </p>
                  )}
                  <p
                    className={calendarConnected ? "connector-connected" : ""}
                    role="status"
                  >
                    {access}
                  </p>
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
                          location.assign(
                            (await api("login", { kind: k })).url,
                          ),
                        )
                      }
                    >
                      {k === "calendar" && calendarConnected
                        ? "Reconnect "
                        : "Connect "}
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
                          setCalendarConnected(false);
                          setAccess("Disconnected");
                        })
                      }
                    >
                      Disconnect Google services
                    </button>
                  )}
                </>
              )}
            </SettingsFrame>
          </div>
        </div>
      )}
    </div>
  );
}
