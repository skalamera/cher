import { at, date, cats, type Data, type Item } from "./model";

type Group = { pieces: Item[]; count: number; last: string };
function tally(groups: Map<string, Group>, pieces: Item[], day: string) {
  const id = JSON.stringify(pieces.map((p) => p.id).sort());
  const group = groups.get(id) ?? { pieces, count: 0, last: day };
  group.count++;
  if (day > group.last) group.last = day;
  groups.set(id, group);
  return id;
}

export function insights(
  items: Item[],
  worn: Data["worn"],
  today: string,
  days: number,
) {
  const start = days ? date(1 - days, at(today)) : "";
  const rows = items.map((item) => ({
    item,
    count: 0,
    last: "",
    total: 0,
    partners: new Set<string>(),
    looks: new Set<string>(),
  }));
  const lookup = new Map(rows.map((r) => [r.item.id, r]));
  const looks = new Map<string, Group>(),
    pairs = new Map<string, Group>();
  const dates = new Map<string, number>();
  const weekdays = Array<number>(7).fill(0);
  let outfits = 0,
    wears = 0;
  for (const entry of worn) {
    if (entry.day > today || !entry.day || date(0, at(entry.day)) !== entry.day)
      continue;
    const pieces = [...new Set(entry.ids)].flatMap(
      (id) => lookup.get(id)?.item ?? [],
    );
    if (!pieces.length) continue;
    for (const piece of pieces) {
      const row = lookup.get(piece.id)!;
      row.total++;
      if (entry.day > row.last) row.last = entry.day;
    }
    if (entry.day < start) continue;
    outfits++;
    wears += pieces.length;
    dates.set(entry.day, (dates.get(entry.day) ?? 0) + 1);
    weekdays[(at(entry.day).getDay() + 6) % 7]++;
    const look = tally(looks, pieces, entry.day);
    pieces.forEach((piece, i) => {
      const row = lookup.get(piece.id)!;
      row.count++;
      row.looks.add(look);
      for (let j = i + 1; j < pieces.length; j++) {
        const other = pieces[j];
        tally(pairs, [piece, other], entry.day);
        row.partners.add(other.id);
        lookup.get(other.id)!.partners.add(piece.id);
      }
    });
  }
  const categories = cats
    .map((cat) => {
      const subset = rows.filter((r) => r.item.cat === cat);
      return {
        cat,
        total: subset.length,
        used: subset.filter((r) => r.count).length,
        wears: subset.reduce((n, r) => n + r.count, 0),
      };
    })
    .filter((r) => r.total)
    .sort((a, b) => b.wears - a.wears);
  const unique = rows.filter((r) => r.count).length;
  const sortedDays = [...dates.keys()].sort();
  let longest = 0,
    streak = 0;
  sortedDays.forEach((day, i) => {
    streak = i && date(1, at(sortedDays[i - 1])) === day ? streak + 1 : 1;
    longest = Math.max(longest, streak);
  });
  return {
    rows,
    unique,
    dates,
    start,
    weekdays,
    longest,
    wears,
    outfits,
    categories,
    looks: [...looks.values()],
    pairs: [...pairs.values()],
    repeats: outfits - looks.size,
  };
}
