import type { Data } from "./model";

// These turns stay on the device, including when the next question uses AI.
export function profileReply(d: Data, text: string, continuing = false) {
  const q = text
    .toLowerCase()
    .replaceAll("’", "'")
    .trim()
    .replace(/[?!.]+$/, "")
    .replace(/^please /, "");
  const name = d.name.trim() === "My closet" ? "" : d.name.trim();
  if (
    /^(?:hi+|hey+|hello+|hiya|good (?:morning|afternoon|evening)|👋)(?:[,\s]+(?:cher|there))?[\s!.,?👋]*$/iu.test(
      q,
    )
  ) {
    const hello = name ? "Hi, " + name + "!" : "Hi!";
    return (
      hello +
      (continuing
        ? " Want to start with a piece from your closet?"
        : " I’m Cher, your personal digital stylist. What are you dressing for today?")
    );
  }
  const all =
    /^(?:what(?:'s| is) (?:in )?my profile|show (?:me )?my profile|what do you (?:know|remember) about me|what are my (?:profile|personal) details)$/.test(
      q,
    );
  const replies: string[] = [];
  if (
    all ||
    /^(?:who am i|what do you call me)$/.test(q) ||
    (/\bmy (?:first )?name\b/.test(q) &&
      /^(?:what|do you|can you|tell me|remind me|say|remember)/.test(q))
  )
    replies.push(
      name ? "Your name is " + name + "." : "Your first name isn’t set.",
    );
  if (
    all ||
    /\bhow old am i\b/.test(q) ||
    (/\bmy age\b/.test(q) && !/wear|style|outfit|dress/.test(q))
  )
    replies.push(
      d.age ? "You’re " + d.age + " years old." : "Your age isn’t set.",
    );
  if (all || (/\bmy gender\b/.test(q) && !/wear|style|outfit|dress/.test(q)))
    replies.push(
      d.gender?.trim()
        ? "Your profile lists your gender as " + d.gender.trim() + "."
        : "Your gender isn’t set.",
    );
  if (replies.length)
    return (
      replies.join(" ") +
      (replies.some((x) => x.includes("isn’t set"))
        ? " You can update it in Settings → Profile."
        : "")
    );
}
