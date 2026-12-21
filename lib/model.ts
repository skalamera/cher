import { z } from "zod";
export const cats = [
  "Tops",
  "Bottoms",
  "Dresses",
  "Outerwear",
  "Shoes",
  "Bags",
  "Accessories",
  "Other",
] as const;
const ids = z.array(z.string()),
  photo = z
    .string()
    .regex(/^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|[0-7])$/);
export const schema = z.object({
  version: z.literal(1),
  onboardingProgress: z.number().int().min(0).max(7).optional(),
  age: z
    .string()
    .regex(/^\d{0,3}$/)
    .optional(),
  gender: z.string().max(80).optional(),
  tryOnFallback: z.boolean().optional(),
  tryOnModel: z.enum(["Gemini", "OpenAI"]).optional(),
  name: z.string(),
  provider: z.enum(["OpenAI", "Gemini"]),
  city: z.string(),
  weatherCity: z.string().max(120).optional(),
  geo: z.boolean(),
  dark: z.boolean(),
  themeVersion: z.number().optional(),
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      cat: z.enum(cats),
      pics: z.array(photo).min(1),
      detail: z.string(),
      fingerprint: z.string().length(1024).or(z.literal("")).optional(),
      sourceHash: z.string().optional(),
    }),
  ),
  refs: z.array(photo.or(z.literal(""))),
  worn: z.array(z.object({ id: z.string(), day: z.string(), ids })),
  notes: z.array(
    z.object({ id: z.string(), text: z.string(), source: z.string() }),
  ),
  ignored: ids,
  chats: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      messages: z.array(
        z.object({
          user: z.boolean(),
          text: z.string(),
          ids: ids.optional(),
          localOnly: z.boolean().optional(),
          // Reply was generated from third-party event data.
          external: z.boolean().optional(),
        }),
      ),
    }),
  ),
  plans: z.record(
    z.string(),
    z.object({ looks: z.array(ids), summary: z.string(), weather: z.string() }),
  ),
  previews: z.record(
    z.string(),
    z.union([photo, z.object({ image: photo, warning: z.string() })]),
  ),
  favorites: z.array(ids),
  backup: z.number(),
  changes: z.number(),
});
export type Data = z.infer<typeof schema>;
export type Item = Data["items"][number];
export const uid = () => crypto.randomUUID();
export function date(offset = 0, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const at = (day: string) => new Date(day + "T12:00:00");
export const key = (ids: string[]) => [...ids].sort().join("|");
export function wear(d: Data, day: string, ids: string[], edit?: string) {
  const clean = [...new Set(ids)].filter((id) =>
    d.items.some((i) => i.id === id),
  );
  if (
    !clean.length ||
    day > date() ||
    d.worn.some(
      (w) => w.id !== edit && w.day === day && key(w.ids) === key(clean),
    )
  )
    return d;
  const worn = [
    { id: edit || uid(), day, ids: clean },
    ...d.worn.filter((w) => w.id !== edit),
  ];
  return learn({ ...d, worn, changes: d.changes + 1 });
}
export function learn(d: Data) {
  const worn = d.worn;
  const notes = d.notes.filter((n) => !n.source.startsWith("Pattern:"));
  for (const i of d.items) {
    const n = worn.filter((w) => w.ids.includes(i.id)).length,
      source = "Pattern:" + i.id;
    if (n >= 3 && !d.ignored.includes(source))
      notes.push({ id: source, text: "Often wears " + i.name, source });
  }
  return { ...d, notes };
}
export const count = (d: Data, id: string) =>
  d.worn.filter((w) => w.ids.includes(id)).length;
export function combos(items: Item[], pin?: Item) {
  const res: string[][] = [];
  for (let i = 0; i < Math.min(8, items.length); i++) {
    const picked: Item[] = [];
    for (const cat of cats) {
      const group = items.filter((a) => a.cat === cat);
      if (!group.length) continue;
      if (cat === "Dresses" && picked.length && pin?.cat !== cat) continue;
      if (pin?.cat === "Dresses" && ["Tops", "Bottoms"].includes(cat)) continue;
      if (cat === "Outerwear" && i % 2 === 0 && pin?.cat !== cat) continue;
      picked.push(
        pin?.cat === cat
          ? pin
          : group[
              (i + (cat === "Shoes" ? Math.floor(i / 2) : 0)) % group.length
            ],
      );
    }
    const ids = picked.map((j) => j.id);
    if (ids.length && !res.some((a) => key(a) === key(ids))) res.push(ids);
  }
  return res.length ? res.slice(0, 3) : items.length ? [[items[0].id]] : [];
}
export function initial(demo = false): Data {
  const d: Data = {
    version: 1,
    provider: "OpenAI",
    tryOnModel: "Gemini",
    name: demo ? "Olivia" : "",
    age: "",
    gender: "",
    city: "",
    geo: false,
    dark: true,
    themeVersion: 1,
    items: [],
    refs: [],
    worn: [],
    notes: [],
    ignored: [],
    chats: [],
    plans: {},
    previews: {},
    favorites: [],
    backup: 0,
    changes: 0,
  };
  if (!demo) return d;
  d.items = [
    "Ivory crewneck",
    "Blue jeans",
    "Leather loafers",
    "Shoulder bag",
    "Camel blazer",
    "Oxford shirt",
    "Wide-leg trousers",
    "White sneakers",
  ].map((name, i) => ({
    id: String(i),
    name,
    cat: cats[[0, 1, 4, 5, 3, 0, 1, 4][i]],
    pics: [String(i)],
    detail: [
      "Cream knit",
      "Blue denim",
      "Black leather",
      "Black leather",
      "Tan wool",
      "Blue cotton",
      "Charcoal",
      "White leather",
    ][i],
  }));
  d.plans[date()] = {
    weather: "64°F · Partly cloudy",
    summary:
      "A cozy knit for the cool morning, with loafers and a structured bag to dress up the denim for lunch.",
    looks: combos(d.items),
  };
  d.chats = [
    "What to wear to brunch",
    "Weekend in the city",
    "Styling my camel blazer",
  ].map((title, i) => ({
    id: uid(),
    title,
    messages: [
      { user: true, text: title },
      {
        user: false,
        text: [
          "Keep it easy with an ivory knit and denim.",
          "Try these sneakers for a long walk.",
          "Layer the blazer over a soft blue shirt.",
        ][i],
        ids: [
          ["0", "1", "2", "3"],
          ["0", "1", "7"],
          ["4", "5", "6", "2"],
        ][i],
      },
    ],
  }));
  return wear(wear(d, date(-1), ["5", "6", "7"]), date(-3), [
    "4",
    "0",
    "6",
    "2",
  ]);
}
