import type { Item } from "./model";
export const fields = ["brand", "color", "type", "material", "style"] as const;
export type Labels = Record<(typeof fields)[number], string>;
export type Tag = Labels & {
  name: string;
  cat: Item["cat"];
  uncertain: boolean;
};
export type Review = {
  item: Item;
  raw: string;
  issues: string[];
  angles?: string[];
  labels?: Labels;
  checked?: boolean;
  keep?: string;
};
export type Job = { id: string; file: File; mode: string; target?: string };
export type Draft = { batch: Review[]; jobs: Job[] };
export const empty: Draft = { batch: [], jobs: [] };

// Compare premultiplied colors and silhouettes. Ignore shared empty margins.
export function similar(a?: string, b?: string) {
  if (!a || !b || a.length !== b.length) return false;
  if (a === b) return true;
  let delta = 0,
    weight = 0;
  for (let i = 0; i < a.length; i += 4) {
    const alpha = a.charCodeAt(i + 3),
      beta = b.charCodeAt(i + 3);
    weight += Math.max(alpha, beta);
    delta += Math.abs(alpha - beta);
    for (let j = i; j < i + 3; j++)
      delta += Math.abs(a.charCodeAt(j) * alpha - b.charCodeAt(j) * beta) / 255;
  }
  return weight > 0 && delta < weight * 0.26;
}
export function matches(batch: Review[], closet: Item[]) {
  const seen = [...closet];
  return batch.map(({ item, keep }) => {
    const match =
      (item.sourceHash &&
        seen.find((other) => other.sourceHash === item.sourceHash)) ||
      seen.find((other) => similar(other.fingerprint, item.fingerprint));
    seen.push(item);
    return match?.id === keep ? undefined : match;
  });
}
