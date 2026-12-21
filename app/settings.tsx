import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  UserRound,
  Link2,
  Brain,
  SlidersHorizontal,
  Settings2,
  ChevronRight,
  ChevronLeft,
  X,
  KeyRound,
} from "lucide-react";
import type { Data } from "../lib/model";
import { api } from "../lib/client";
import "./settings.css";

const pages = [
  {
    name: "Profile",
    icon: UserRound,
    hint: "Personal details and body photos",
  },
  { name: "Connectors", icon: Link2, hint: "Weather, calendar and email" },
  { name: "Memory", icon: Brain, hint: "Style preferences and notes" },
  {
    name: "Models",
    icon: SlidersHorizontal,
    hint: "Chat, virtual try-on and API keys",
  },
  { name: "General", icon: Settings2, hint: "Appearance, history and backups" },
];
export function isSettings(page: string) {
  return page === "Settings" || pages.some((p) => p.name === page);
}

export function SettingsFrame({
  page,
  onPage,
  children,
}: {
  page: string;
  onPage: (s: string) => void;
  children: ReactNode;
}) {
  const shell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const headings = shell.current?.querySelectorAll("h2");
    headings?.forEach((heading) => {
      if (
        heading.offsetWidth &&
        (page === "Settings"
          ? heading.textContent === "Settings"
          : heading.textContent === page)
      )
        heading.focus({ preventScroll: true });
    });
  }, [page]);
  if (!isSettings(page)) return children;
  const root = page === "Settings",
    active = root ? "Profile" : page;
  return (
    <>
      <div
        className="settings-shell"
        data-root={root}
        ref={shell}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const controls = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              "button:enabled,input:enabled,select:enabled,a[href]",
            ),
          ).filter((el) => el.getClientRects().length);
          const first = controls[0],
            last = controls.at(-1);
          if (!first || !last) return;
          if (
            event.shiftKey &&
            (document.activeElement === first ||
              document.activeElement?.tagName === "H2")
          ) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        <section className="settings-index">
          <div className="split">
            <h2 tabIndex={-1}>Settings</h2>
            <button
              className="icon settings-mobile"
              aria-label="Close"
              onClick={() => onPage("")}
            >
              <X />
            </button>
          </div>
          <nav aria-label="Settings pages">
            {pages.map(({ name, icon: Icon, hint }) => (
              <button
                key={name}
                aria-label={name}
                aria-current={active === name ? "page" : undefined}
                onClick={() => onPage(name)}
              >
                <Icon />
                <span>
                  {name}
                  <small>{hint}</small>
                </span>
                <ChevronRight className="settings-mobile" />
              </button>
            ))}
          </nav>
        </section>
        <section className="settings-content">
          <div className="split">
            <button
              className="icon settings-mobile"
              aria-label="Back to settings"
              onClick={() => onPage("Settings")}
            >
              <ChevronLeft />
            </button>
            <h2 tabIndex={-1}>{active}</h2>
            <button
              className="icon"
              aria-label="Close"
              onClick={() => onPage("")}
            >
              <X />
            </button>
          </div>
          <div className="settings-scroll" key={page}>
            {children}
          </div>
        </section>
      </div>
    </>
  );
}

export type KeyStatus = {
  gemini?: boolean;
  openai?: boolean;
  personalKeys?: string[];
};
export function ProviderKeys({
  status,
  updated,
}: {
  status: KeyStatus;
  updated: (status: KeyStatus) => void;
}) {
  const [editing, edit] = useState<Data["provider"]>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function change(provider: Data["provider"], key: string | null) {
    setSaving(true);
    setError("");
    try {
      const next = await api("keys", { provider, key });
      updated(next);
      edit(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update key.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="provider-keys">
      <h3>API keys</h3>
      <p>
        Session keys take priority over server keys. After 12 hours, a server
        restart or removal, Clad uses the server key if available. Keys stay out
        of closet backups.
      </p>
      {(["Gemini", "OpenAI"] as const).map((provider) => {
        const personal = status.personalKeys?.includes(provider);
        const available = provider === "Gemini" ? status.gemini : status.openai;
        return (
          <div key={provider} className="key-block">
            <div className="split">
              <KeyRound />
              <div>
                {provider}
                <small>
                  {personal
                    ? "Session key"
                    : available
                      ? "Server key"
                      : "No key added"}
                </small>
              </div>
              <button
                disabled={saving}
                aria-expanded={editing === provider}
                aria-label={
                  editing === provider
                    ? "Cancel"
                    : (personal ? "Manage " : "Add ") + provider + " key"
                }
                onClick={() => {
                  edit(editing === provider ? undefined : provider);
                  setError("");
                }}
              >
                {editing === provider
                  ? "Cancel"
                  : personal
                    ? "Manage"
                    : "Add key"}
              </button>
            </div>
            {editing === provider && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const field = form.elements.namedItem(
                    "credential",
                  ) as HTMLInputElement;
                  void change(provider, field.value.trim());
                  form.reset();
                }}
              >
                <input
                  autoFocus
                  required
                  type="password"
                  name="credential"
                  minLength={16}
                  maxLength={512}
                  autoComplete="new-password"
                  spellCheck={false}
                  aria-label={provider + " API key"}
                  placeholder={"Paste " + provider + " API key"}
                />
                <div className="row">
                  <button className="primary" disabled={saving}>
                    Save key
                  </button>
                  {personal && (
                    <button
                      disabled={saving}
                      type="button"
                      onClick={() => change(provider, null)}
                    >
                      Remove key
                    </button>
                  )}
                </div>
                {error && <p role="alert">{error}</p>}
              </form>
            )}
          </div>
        );
      })}
    </section>
  );
}
