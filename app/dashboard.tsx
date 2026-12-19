import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Layers,
  Repeat2,
  Shirt,
  Sparkles,
} from "lucide-react";
import { insights } from "../lib/insights";
import { date, at, type Item, type Data } from "../lib/model";
import { Pic } from "./pic";
import "./dashboard.css";

type Props = {
  items: Item[];
  worn: Data["worn"];
  today: string;
  onItem: (item: Item) => void;
  onStudio: (ids: string[]) => void;
  onLog: () => void;
  onAdd: () => void;
  onDay: (value: string) => void;
};
const percent = (n: number, total: number) =>
  total ? Math.round((100 * n) / total) + "%" : "—";
const times = (n: number) => (n === 1 ? "1 wear" : n + " wears");
const ago = (last: string, today: string) => {
  if (!last) return "Never worn";
  const n = (Date.parse(today) - Date.parse(last)) / 86400000;
  return n === 0 ? "Today" : n === 1 ? "Yesterday" : n + " days ago";
};
function Photo({ piece }: { piece: Item }) {
  return (
    <span className="dash-photo">
      <Pic src={piece.pics[0]} label={piece.name} />
    </span>
  );
}
function Ranked<T>({
  entries,
  render,
  limit = 5,
}: {
  entries: T[];
  render: (entry: T) => ReactNode;
  limit?: number;
}) {
  const [all, setAll] = useState(false);
  return (
    <>
      {entries.slice(0, all ? undefined : limit).map(render)}
      {entries.length > limit && (
        <button className="more" onClick={() => setAll(!all)}>
          {all ? "Show less" : "View all " + entries.length}
        </button>
      )}
    </>
  );
}
export function Dashboard({
  items,
  worn,
  today,
  onItem,
  onStudio,
  onLog,
  onAdd,
  onDay,
}: Props) {
  const [days, setDays] = useState(30),
    [sort, setSort] = useState("Most worn"),
    [cat, setCat] = useState("All categories"),
    [kind, setKind] = useState("Pairs"),
    [rare, setRare] = useState(false),
    [gap, setGap] = useState(30);
  const stats = useMemo(
    () => insights(items, worn, today, days),
    [items, worn, today, days],
  );
  const {
    rows,
    unique,
    outfits,
    wears,
    dates,
    looks,
    weekdays,
    categories,
    repeats,
  } = stats;
  const ranked = rows
    .filter((r) => (cat === "All categories" || cat === r.item.cat) && r.count)
    .sort(
      (a, b) =>
        (sort === "Most versatile" ? b.partners.size - a.partners.size : 0) ||
        (sort === "Least worn" ? a.count - b.count : b.count - a.count) ||
        b.last.localeCompare(a.last) ||
        a.item.name.localeCompare(b.item.name),
    );
  const groups = [
    ...(kind === "Pairs"
      ? stats.pairs
      : looks.filter((g) => g.pieces.length >= 2)),
  ].sort(
    (a, b) =>
      (rare ? 1 : -1) * (a.count - b.count) || b.last.localeCompare(a.last),
  );
  const unused = rows
    .filter((r) => !r.last || r.last <= date(-gap, at(today)))
    .sort((a, b) => a.last.localeCompare(b.last));
  const never = rows.filter((r) => !r.last).length;
  const once = rows.filter((r) => r.count === 1).length;
  const repeated = unique - once;
  const distribution = [
    ["Worn twice or more", repeated],
    ["Worn once", once],
    ["No wears", items.length - unique],
  ] as const;
  const max = Math.max(1, ...weekdays);
  const [selectedWeekday, setWeekday] = useState<number | null>(null);
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const average = outfits ? (wears / outfits).toFixed(1) : "—";
  const metrics = [
    {
      icon: CalendarDays,
      label: "Outfits logged",
      value: outfits,
      note: dates.size + " active " + (dates.size === 1 ? "day" : "days"),
    },
    {
      icon: Shirt,
      label: "Pieces worn",
      value: unique,
      note: "of " + items.length + " in your closet",
    },
    {
      icon: Layers,
      label: "Distinct looks",
      value: looks.length,
      note: average + " pieces per outfit",
    },
    {
      icon: Repeat2,
      label: "Repeat rate",
      value: percent(repeats, outfits),
      note: repeats + " repeat " + (repeats === 1 ? "outfit" : "outfits"),
    },
  ];
  return (
    <div className="insights">
      <div className="dash-head">
        <h1>
          Wardrobe insights<span>.</span>
        </h1>
        <select
          aria-label="Reporting period"
          value={days}
          onChange={(e) => {
            setDays(+e.target.value);
            setWeekday(null);
          }}
        >
          {[7, 30, 90, 365, 0].map((n) => (
            <option key={n} value={n}>
              {n ? "Last " + n + " days" : "All time"}
            </option>
          ))}
        </select>
      </div>
      <p className="dash-sub">Based on confirmed outfits in your calendar.</p>
      {!items.length ? (
        <div className="dash-empty">
          <Shirt />
          <h2>Start with your closet</h2>
          <p>Add pieces and log outfits to see your habits here.</p>
          <button className="primary" onClick={onAdd}>
            Add pieces
          </button>
        </div>
      ) : (
        <>
          <div className="metrics">
            {metrics.map(({ icon: Icon, label, value, note }) => (
              <div key={label}>
                <span>
                  <Icon />
                  {label}
                </span>
                <strong>{value}</strong>
                <small>{note}</small>
              </div>
            ))}
          </div>
          {!outfits && (
            <div className="dash-empty">
              <h2>
                {worn.length
                  ? "No outfits in this period"
                  : "Your first look starts here"}
              </h2>
              <p>
                Confirm an outfit to see your most worn pieces and combinations.
              </p>
              <button className="primary" onClick={onLog}>
                Log an outfit
              </button>
            </div>
          )}
          <div className="dash-columns">
            <section className="panel">
              <div className="panel-head">
                <h2>In rotation</h2>
                <select
                  aria-label="Rank pieces"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  {["Most worn", "Least worn", "Most versatile"].map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </div>
              <select
                className="category-choice"
                aria-label="Filter ranked pieces"
                value={cat}
                onChange={(e) => setCat(e.target.value)}
              >
                <option>All categories</option>
                {categories.map((c) => (
                  <option key={c.cat}>{c.cat}</option>
                ))}
              </select>
              {ranked.length ? (
                <Ranked
                  entries={ranked}
                  key={cat + sort + days}
                  render={(r) => {
                    const measure = (row: typeof r) =>
                      sort === "Most versatile" ? row.partners.size : row.count;
                    const maxValue =
                      sort === "Most versatile" ? measure(ranked[0]) : outfits;
                    return (
                      <button
                        className="dash-rank"
                        key={r.item.id}
                        onClick={() => onItem(r.item)}
                      >
                        <Photo piece={r.item} />
                        <span className="dash-name">
                          {r.item.name}
                          <span className="track">
                            <i
                              style={{
                                width: percent(measure(r), maxValue || 1),
                              }}
                            />
                          </span>
                        </span>
                        <span className="dash-number">
                          {sort === "Most versatile"
                            ? r.partners.size + " pairings"
                            : times(r.count)}
                          <small>
                            {sort === "Most versatile"
                              ? times(r.count)
                              : percent(r.count, outfits) + " of looks"}
                          </small>
                        </span>
                      </button>
                    );
                  }}
                />
              ) : (
                <p>No pieces worn in this selection.</p>
              )}
            </section>
            <section className="panel coverage">
              <h2>Closet coverage</h2>
              <div
                className="donut"
                style={{
                  background:
                    "conic-gradient(var(--ink-purple) " +
                    (repeated / items.length) * 360 +
                    "deg,var(--soft-purple) 0 " +
                    (unique / items.length) * 360 +
                    "deg,var(--ring-base) 0)",
                }}
              >
                <div>
                  <strong>{percent(unique, items.length)}</strong>
                  <small>of closet worn</small>
                </div>
              </div>
              {distribution.map(([label, n], i) => (
                <div className="legend" key={label}>
                  <i
                    style={{
                      background: [
                        "var(--ink-purple)",
                        "var(--soft-purple)",
                        "var(--ring-base)",
                      ][i],
                    }}
                  />
                  {label}
                  <b>{n}</b>
                </div>
              ))}
            </section>
          </div>
          <section className="panel rediscover">
            <div className="panel-head">
              <h2>
                <Sparkles /> Rediscover
              </h2>
              <select
                aria-label="Inactivity threshold"
                value={gap}
                onChange={(e) => setGap(+e.target.value)}
              >
                {[14, 30, 60, 90, 180].map((n) => (
                  <option key={n} value={n}>
                    {n}+ days
                  </option>
                ))}
              </select>
            </div>
            <p>
              Across all time · {never} never worn · {unused.length - never}{" "}
              last worn at least {gap} days ago
            </p>
            {unused.length ? (
              <div className="forgotten">
                {unused.map((r) => (
                  <button key={r.item.id} onClick={() => onItem(r.item)}>
                    <Photo piece={r.item} />
                    <span>{r.item.name}</span>
                    <small>{ago(r.last, today)}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p>Every piece has been worn in the last {gap} days.</p>
            )}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Combinations</h2>
              <div className="combo-options">
                <div className="dash-toggle">
                  {["Pairs", "Full looks"].map((k) => (
                    <button
                      key={k}
                      aria-pressed={kind === k}
                      onClick={() => setKind(k)}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Rank combinations"
                  value={rare ? "Least common" : "Most common"}
                  onChange={(e) => setRare(e.target.value === "Least common")}
                >
                  <option>Most common</option>
                  <option>Least common</option>
                </select>
              </div>
            </div>
            <p>
              {kind === "Pairs"
                ? "Two pieces worn together, even in different outfits."
                : "The same set of two or more pieces, in any order."}{" "}
              Select a combination to open it in Studio.
            </p>
            {groups.length ? (
              <Ranked
                entries={groups}
                key={kind + rare + days}
                render={(g) => (
                  <button
                    className="combo-line"
                    key={JSON.stringify(g.pieces.map((x) => x.id))}
                    onClick={() => onStudio(g.pieces.map((i) => i.id))}
                  >
                    <span className="combo-pics">
                      {g.pieces.slice(0, 4).map((i) => (
                        <Photo key={i.id} piece={i} />
                      ))}
                    </span>
                    <span className="dash-name">
                      {g.pieces.map((i) => i.name).join(" + ")}
                      <small>Last worn · {ago(g.last, today)}</small>
                    </span>
                    <b>{times(g.count)}</b>
                    <ArrowUpRight />
                  </button>
                )}
              />
            ) : (
              <p>Log two pieces in the same outfit to see combinations.</p>
            )}
          </section>
          <div className="dash-columns">
            <section className="panel">
              <h2>Weekly rhythm</h2>
              <p>
                Outfits logged by weekday · Longest streak {stats.longest}{" "}
                {stats.longest === 1 ? "day" : "days"}
              </p>
              <div className="week">
                {weekdays.map((n, i) => (
                  <button
                    key={i}
                    disabled={!n}
                    aria-pressed={i === selectedWeekday}
                    onClick={() => setWeekday(i === selectedWeekday ? null : i)}
                  >
                    <b>{n}</b>
                    <i style={{ height: Math.max(2, (95 * n) / max) + "px" }} />
                    <small>{labels[i]}</small>
                  </button>
                ))}
              </div>
              {selectedWeekday !== null && (
                <div className="day-links">
                  {[...dates.keys()]
                    .filter(
                      (day) => (at(day).getDay() + 6) % 7 === selectedWeekday,
                    )
                    .sort()
                    .reverse()
                    .map((day) => (
                      <button key={day} onClick={() => onDay(day)}>
                        {day} · {dates.get(day)} <ChevronRight />
                      </button>
                    ))}
                </div>
              )}
            </section>
            <section className="panel">
              <h2>By category</h2>
              <p>Pieces worn out of pieces owned</p>
              {categories.map((c) => (
                <div className="cat-line" key={c.cat}>
                  <span>{c.cat}</span>
                  <span className="track">
                    <i style={{ width: percent(c.used, c.total) }} />
                  </span>
                  <small>
                    {c.used} / {c.total}
                  </small>
                  <b>{times(c.wears)}</b>
                </div>
              ))}
            </section>
          </div>
          <details>
            <summary>How these numbers work</summary>
            <p>
              Each confirmed outfit counts once, even when you log several on
              one day. Each piece counts once per outfit. Repeat rate is the
              share of outfits already worn earlier in the selected period.
              Versatility counts distinct companion pieces. Least worn and least
              common include only logged pieces and combinations. Coverage uses
              your current closet. Rediscover checks your entire history,
              regardless of the reporting period. A missing log doesn’t prove an
              item stayed at home.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
