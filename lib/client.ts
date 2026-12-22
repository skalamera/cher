import { at, date, type Data, type Item } from "./model";
import { small } from "../app/capture";
export async function api(path: string, body?: unknown) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.error || "Request failed. Try again.",
    );
  return r.json();
}
export function bounds(day: string) {
  const start = at(day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}
// Past-tense wearing ("I wore", "I have worn", "was I wearing").
const past =
  /\b(wore|(?:have|has|had|['’]ve|['’]d|was|were)\s+(?:(?:already|just|previously|also|actually)\s+)?worn|was (?:i )?wearing|did i wear)\b/i;
// First-person declarative past wearing ("I wore", "I was wearing", "I have worn").
const firstPersonPast =
  /\bi(?: wore| was wearing|(?: have| had|['’]ve|['’]d)\s+(?:(?:already|just|previously|also|actually)\s+)?worn)\b/i;
// A hypothetical opener ("if/what if/suppose/say I wore boots, which dress
// ...") frames a question, not a statement; "if I remember correctly I wore
// ..." qualifies the memory, not the wearing, and "if it helps, I wore ..."
// is a courtesy, not a condition. A conjunction, dash or parenthesis may
// introduce the opener ("I wore boots Friday, but what if I wore flats?").
const openerLead = String.raw`(?:\b(?:and|but|or|so|though)\s+|[(\u2013\u2014-]\s*)`;
const openerWord = String.raw`(?:(?:what\s+)?if(?!\s+(?:it\s+helps|I\s+(?:remember|recall)\s+correctly)\b)|suppose|say)\b`;
const hypothetical = new RegExp(
  String.raw`^\s*${openerLead}*${openerWord}`,
  "i",
);
// Sentence stop: ".", "?", "!" or ";", except a "." between two digits
// ("size 8.5"), which is a decimal point, not a boundary. Shared by the
// Record sentence filter in app/page.tsx and the tense analysis below.
export const sentenceStop = /[?!;]|(?<!\d)\.|\.(?!\d)/;
// Clause stop: a sentence stop, a comma or a newline (the clausesOf model).
const clauseStop = /[?!;,\n]|(?<!\d)\.|\.(?!\d)/;
// Clauses of a sentence for the opener scan: split at a comma or newline,
// and ahead of a conjunction, dash or parenthesis that introduces an opener
// with no comma of its own ("I wore boots Friday but what if I wore flats
// tomorrow?"), so an opener always starts its own clause and the anchored
// test above sees it. Shared by hypotheticalWear and recordStatement so the
// Record gate and the record text agree on where the musing begins. A comma
// right ahead of such an opener (", but what if") leaves no clause between
// the two splits; the empty piece is dropped. Each run of lead tokens is
// consumed once and the opener tested at its end with a sticky match: a
// lookahead split (`\s*(?=lead+opener)`) would retry the run from every
// index, so a pasted divider line ("----") made the parse quadratic.
const leadRun = new RegExp(`${openerLead}+`, "gi");
const opening = new RegExp(openerWord, "iy");
const clausesOf = (sentence: string) => {
  const parts: string[] = [];
  let start = 0;
  for (const run of sentence.matchAll(leadRun)) {
    opening.lastIndex = run.index + run[0].length;
    if (!opening.test(sentence)) continue;
    parts.push(sentence.slice(start, run.index).trimEnd());
    start = run.index;
  }
  parts.push(sentence.slice(start));
  // Whitespace-only pieces (", \n") are dropped too, so positional rules
  // over the clause list ("the clause after the weekday") see no ghost.
  return parts.join(",").split(/[,\n]/).filter((c) => c.trim());
};
// Whether the past verb in a question is hypothetical: an opener in its own
// clause or in any earlier clause of the same sentence ("This Friday,
// suppose, for the show, I wore boots, which dress fits?"). The clauses are
// located by the first-person past form ("I wore", "I was wearing", "I have
// worn"), so a third-person "she wore" ahead of them cannot hide the opener;
// other past forms fall back to the first past clause. A sentence holding an
// unopened first-person statement is a statement even when a later clause
// muses ("I wore boots Friday, what if I had worn loafers instead?"), so
// every first-person clause must be opened. Openers only reach forward, so
// the first first-person clause decides for all of them in one pass. The
// same rule holds across sentences: "I wore boots Friday. What if I wore
// flats?" is the comma form with a different separator, so the message is
// hypothetical only when EVERY sentence holding a first-person form is opened.
export const hypotheticalWear = (question: string) => {
  // When the message states a first-person past form anywhere, only
  // sentences holding that form may count: a third-person "what if she wore"
  // elsewhere must not suppress an explicit record request.
  const hasMine = firstPersonPast.test(question);
  const verdicts = question.split(sentenceStop).map((sentence) => {
    const clauses = clausesOf(sentence);
    const opened = (verb: number) =>
      clauses.slice(0, verb + 1).some((c) => hypothetical.test(c));
    for (let i = 0; i < clauses.length; i++) {
      if (firstPersonPast.test(clauses[i])) return opened(i);
    }
    // No first-person form in this sentence: abstain when another has one.
    if (hasMine) return undefined;
    const verb = clauses.findIndex((c) => past.test(c));
    return verb >= 0 && opened(verb);
  });
  const decided = verdicts.filter((v): v is boolean => v !== undefined);
  return hasMine ? decided.every(Boolean) : decided.some(Boolean);
};
// Words that look like cues but describe rather than ask: the event noun
// "show" ("the fashion show") is not the imperative cue, and a declarative
// introduction ("here's what I wore", "this is what I wore") is not the
// question word ("what about what I wore"). Neutralise them before every
// cue-derived check. The determiner stays so "for the show this Friday"
// keeps a token between "for" and "this <day>" and cannot collapse into the
// "for this <day>" request frame. "about" as an approximation ("at about
// noon") is excluded in `asks` itself. Shared by requestedDay and
// recordStatement.
const stripNonCues = (s: string) =>
  s
    // The full event name folds first, so "the show and tell" cannot lose
    // "the show" and leave "tell" behind as a cue.
    .replace(/\bshow\s+and\s+tell\b/gi, "showandtell")
    // A weekday-qualified or possessive event ("the Friday show", "Friday's
    // show") is the same noun.
    .replace(
      /\b(fashion|(?:(?:the|a|my|our)\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)['’]s|(?:the|a|my|our)(?:\s+(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))?)\s+show\b/gi,
      "$1",
    )
    .replace(/\b(here|this|that|it)(?:['’]s|\s+(?:is|was))\s+what\b/gi, "$1");
// A request FRAMING that opens a clause: an imperative lead ("Suggest ... for
// Friday", "please pick ..."), "I/we need|want ..." (any object: "an outfit",
// "shoes", "help", "to wear a dress"), a question lead ("What about Friday",
// "Which coat for Friday", "How about Friday", not "what I wore"), "any
// ideas"/"options", or a purpose ahead of the imperative ("For work suggest
// an outfit for Friday"). A weekday, with or without a modifier, may front
// the framing ("For Friday pick a dress", "On Friday I need an outfit",
// "Friday I need an outfit", "this Friday I need an outfit"), and a contrast
// may lead it ("but what about Friday?"). A question to the assistant ("can
// you suggest shoes?") frames a request too. "I need/want to say|mention|
// remember ..." reports rather than asks, so it is not a framing.
// Declarative uses of cue words are judged on the stripNonCues form. Shared
// by requestedDay (the bare-weekday veto) and recordStatement (the Record
// cut), so the planning day and the record text agree on what is a request.
const bareCue =
  /^\s*(?:(?:and|but|so|then|now|ok|okay|also)[,\s]+)*(?:(?:(?:for|on)\s+)?(?:(?:this|next|coming|upcoming)\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)[,\s]+)?(?:please[,\s]+)?(?:(?:can|could|would|will)\s+you\b|(?:suggest|recommend|pick|choose|find|give|show|help|tell|let)\b|for\s+\w+\s+(?:suggest|recommend)\b|(?:(?:i|we)\s+)?(?:need|want)\b(?!\s+to\s+(?:say|mention|remember|note|tell\s+you|vent)\b)|(?:what|which)\b(?!\s+(?:i|we|she|he|they)\s+wore)|how\s+about\b|(?:any\s+)?(?:ideas?|options?)\b)/i;
// A full or contracted future modal in a planning clause ("but Friday it
// will be too cold", "but Friday, it'll rain"); the same set as `modal` in
// requestedDay plus the contraction.
const planningModal =
  /(?:['’]ll|\b(?:should|will|shall|going to|plan|can|could|may))\b/i;
// A contrast that introduces a weekday ("but Friday", "but on this Friday"),
// and the same standing alone in its clause ("but Friday, it'll ...").
const contrastDay =
  /^\s*but\s+(?:(?:on|for)\s+)?(?:this\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i;
const standaloneDay =
  /^\s*but\s+(?:(?:on|for)\s+)?(?:this\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s*$/i;
// A first-person past wear joined to a planning clause by a coordinator ("I
// could only find sandals so I wore those"), and the same leading the next
// clause (", so I wore those"): an assertion, not a relative reference.
const assertedPast = new RegExp(
  String.raw`\b(?:so|and|then|but)\s+${firstPersonPast.source}`,
  "i",
);
const assertedLead = new RegExp(
  String.raw`^\s*(?:so|and|then|but)\s+${firstPersonPast.source}`,
  "i",
);
// The factual part of a Record sentence: the clauses ahead of the first
// hypothetical opener ("I wore boots Friday, what if I wore flats tomorrow?"
// or "I wore boots Friday but what if I wore flats tomorrow?" -> "I wore
// boots Friday"), or "" when no literal "I wore" is left there ("I was
// wearing boots, what if I wore flats?", "But what if I wore flats?"). Item
// names and the day of a record come from this prefix only, so a musing
// cannot leak into it.
// `now` pins the clock for the record day (tests); a non-Date second argument
// (the index from `.map(recordStatement)` in app/page.tsx) is ignored.
export function recordStatement(sentence: string, now?: unknown) {
  const clauses = clausesOf(sentence);
  const opener = clauses.findIndex((c) => hypothetical.test(c));
  const fact = opener < 0 ? sentence : clauses.slice(0, opener).join(",");
  const factClauses = opener < 0 ? clauses : clauses.slice(0, opener);
  if (!/\bi wore\b/i.test(fact)) return "";
  // Planning clauses after the fact are not part of the record either, so
  // the planning day cannot date the past wear (app/page.tsx takes the
  // record day from this text). Both are judged on the clausesOf model that
  // requestedDay uses, so they agree on what is a clause:
  // - a contrasted weekday with a future modal (", but Friday, it'll be too
  //   cold", "but Friday it will be too cold", see `contrasted` and `modal`
  //   in requestedDay) or a request after the standalone weekday (", but
  //   Friday, I need shoes"), unless that clause is itself a past wear ahead
  //   of the modal ("but Friday, I wore boots I'll never wear again" states
  //   a second day; "but Friday, I'll wear the boots I wore yesterday" plans,
  //   while a wear asserted after the modal and joined to it, "but Friday, I
  //   could only find sandals so I wore those", is a fact);
  // - a request framing (`bareCue`: ", I need an outfit for Friday", ", what
  //   about Friday?"), which requestedDay treats as the planning cue. A
  //   declarative relative clause ("which I paired with boots") continues
  //   the fact.
  // A cut must not lose the wear's own date: an interjection or relative
  // clause that bareCue reads as a framing ("which were comfy", "let me
  // think") names no day of its own, so when the clauses ahead of it name no
  // day either, and the next day-bearing clause is a plain past day of the
  // wear itself (not a cut, and not a comparison with its own past verb such
  // as "like the pair I wore yesterday"), that clause is part of the fact and
  // the scan moves on to a later cut. The guard date is read from the fact
  // only up to that day clause, so a trailing plan ("what about tomorrow?")
  // cannot move it. The scan is a single pass: the day of the fact prefix is
  // tracked incrementally and requestedDay runs at most once.
  const clock = now instanceof Date ? now : new Date();
  const dayWord =
    /\b(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|yesterday|today|tomorrow|ago)\b|\b\d{4}-\d\d-\d\d\b/i;
  const planningCut = (c: string, i: number) => {
    if (i === 0) return false;
    if (/^\s*which\s+(?:i|we)\s+(?:paired|matched|styled)\b/i.test(c))
      return false;
    if (bareCue.test(stripNonCues(c))) return true;
    if (!contrastDay.test(c)) return false;
    const standalone = standaloneDay.test(c);
    const planning = standalone ? (factClauses[i + 1] ?? "") : c;
    if (standalone && bareCue.test(stripNonCues(planning))) return true;
    const future = planning.search(planningModal);
    if (future < 0 || firstPersonPast.test(planning.slice(0, future)))
      return false;
    // A wear asserted after the modal ("I could only find sandals so I wore
    // those", or the same split at a comma) is a fact; a relative reference
    // ("I'll wear the boots I wore yesterday") still plans.
    const next = factClauses[standalone ? i + 2 : i + 1] ?? "";
    return !(
      assertedPast.test(planning.slice(future)) || assertedLead.test(next)
    );
  };
  const n = factClauses.length;
  const isCut = factClauses.map(planningCut);
  const hasDay = factClauses.map((c) => dayWord.test(c));
  // dating[i]: the first day-bearing clause after i when it dates the wear
  // itself, else -1.
  const dating = new Array<number>(n).fill(-1);
  for (let i = n - 2; i >= 0; i--) {
    const k = i + 1;
    dating[i] = hasDay[k]
      ? !isCut[k] && !past.test(factClauses[k])
        ? k
        : -1
      : dating[k];
  }
  const today = date(0, clock);
  let seenIWore = false;
  let seenDay = false;
  for (let cut = 1; cut < n; cut++) {
    seenIWore ||= /\bi wore\b/i.test(factClauses[cut - 1]);
    seenDay ||= hasDay[cut - 1];
    if (!isCut[cut] || !seenIWore) continue;
    if (!hasDay[cut] && !seenDay && dating[cut] > 0) {
      const spanDay = requestedDay(
        factClauses.slice(0, dating[cut] + 1).join(","),
        clock,
      );
      if (spanDay < today) {
        // Every clause up to the day clause is dayless and shares this span,
        // so resume after it; it is not a cut and now dates the prefix.
        cut = dating[cut];
        continue;
      }
    }
    return factClauses.slice(0, cut).join(",");
  }
  return fact;
}
export function requestedDay(
  question: string,
  now = new Date(),
  pastDefault = false,
) {
  const explicit = question.match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
  if (explicit) return explicit;
  const ago = question.match(/(\d+) days? ago/i);
  if (ago || /\byesterday\b/i.test(question))
    return date(ago ? -Number(ago[1]) : -1, now);
  if (/\btomorrow\b/i.test(question)) return date(1, now);
  const weekdays = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  const named = question.match(
    /\b(?:(last|previous|next|this|coming|upcoming)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
  );
  if (!named) return date(0, now);
  const modifier = named[1]?.toLowerCase();
  const target = weekdays.indexOf(named[2].toLowerCase());
  let offset = (target - now.getDay() + 7) % 7;
  if (modifier === "last" || modifier === "previous")
    offset = offset ? offset - 7 : -7;
  else if (
    modifier === "next" ||
    modifier === "coming" ||
    modifier === "upcoming"
  ) {
    if (offset === 0) offset = 7;
  } else if (pastDefault) {
    // Past-tense statements mean the most recent occurrence, including today.
    offset = offset ? offset - 7 : 0;
  } else {
    // Judge tense in the clause that holds the weekday; a clause with no verb
    // cue ("On Friday, I wore...", "jeans, boots on Friday") defers to its
    // sentence. "this <day>" points forward on its own, so a past verb in
    // another clause reaches it only when that clause describes the weekday:
    // it carries no time anchor of its own ("I wore jeans last week, interview
    // this Friday", "Interview this Friday, I wore jeans last week") and no
    // request opens between the two. An EARLIER clause counts only through a
    // bare item list ("I wore jeans, boots and a sweater this Friday", not
    // "I wore jeans, suggest a shirt, pants and shoes to wear this Friday" or
    // "I wore jeans, this Friday I need an outfit"); a LATER one counts as a
    // direct statement ("This Friday for work, I wore jeans", not "This
    // Friday, suggest ... what I wore" or "Suggest an outfit for this Friday,
    // I wore jeans"). Purpose phrases ("for work", "for this event", "my last
    // clean shirt") are neither requests nor anchors.
    const pos = named.index!;
    // Linear boundary walks: a `[^...]*$` search would rescan the prefix per index.
    // A "." between two digits ("size 8.5") is a decimal point, never a stop.
    const decimal = (i: number) =>
      question[i] === "." &&
      /\d/.test(question[i - 1] ?? "") &&
      /\d/.test(question[i + 1] ?? "");
    const before = (stops: string) => {
      let i = pos;
      while (i && !(stops.includes(question[i - 1]) && !decimal(i - 1))) i--;
      return i;
    };
    const after = (stops: RegExp) => {
      const e = question.slice(pos).search(stops);
      return e < 0 ? undefined : pos + e;
    };
    // A clause ends at a newline on both sides of the weekday, as clausesOf
    // says, so the modal guard and the weekday clause cannot read a verb
    // from another line ("I wore boots this Friday\nCan you suggest ...").
    const clause = question.slice(before(".?!;,\n"), after(clauseStop));
    const modal = /\b(should|will|shall|going to|plan|can|could|may)\b/i;
    // Words that open a new request rather than continue an item list or a
    // plain statement. A bare "for" is a purpose ("for work", "for this
    // event"); only "for this <day>" frames a request, and the weekday clause
    // itself is a request only through a cue word ("Suggest ... for this
    // Friday"), never through that preposition ("For this Friday, I wore
    // jeans"). Subject pronouns mark a new clause after a list ("..., this
    // Friday I need an outfit") but also open any past statement ("This
    // Friday, I wore jeans"), so they count only before the weekday.
    const cue =
      "what|which|how|when|where|who|why|let|suggest|recommend|pick|choose|find|give|show|help|tell|need|want|think|idea|ideas|option|options|outfit|something|anything";
    const asks = `${cue}|for(?=\\s+this\\s+(?:${weekdays.join("|")})\\b)|about(?!\\s+(?:\\d|noon\\b|midnight\\b|midday\\b))`;
    const request = new RegExp(`\\b(${asks}|i|we|you)\\b`, "i");
    const asked = new RegExp(`\\b(${asks})\\b`, "i");
    const cued = new RegExp(`\\b(${cue})\\b`, "i");
    // A past clause with its own time anchor describes that time, not the
    // weekday; "last"/"previous" anchor only with a time noun ("last week",
    // "last two weeks"), not an item ("my last clean shirt"), or as the
    // occasion the clothes were worn to ("to the previous dinner", "to the
    // last one"), which names an earlier event. Idioms that modify the
    // wearing itself ("at the last minute", "for the last time") and
    // durations within the day ("for the last 30 minutes of my shift") name
    // no earlier event.
    const anchor = new RegExp(
      `\\b((?:last|previous)\\s+(?:(?:\\d+|two|three|four|five|six|seven|eight|nine|ten|few|couple of|several)\\s+(?:days|nights|weeks|weekends|months|years|seasons)|night|week|weekend|month|year|season|time(?<!\\bfor\\s+the\\s+(?:last|previous)\\s+time)|${weekdays.join("|")})|(?:to|at|for)\\s+(?:the|our|my|a|an)\\s+(?:last|previous)\\s+(?!(?:minute|second|hour|moment|time)\\b|(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|few|couple of|several)\\s+(?:seconds?|minutes?|hours?)\\b)\\w+|yesterday|ago|this morning|earlier)\\b`,
      "i",
    );
    if (!modal.test(clause)) {
      // A hypothetical opener at or ahead of the past verb in this sentence
      // ("Suppose I wore boots this Friday, which dress fits?", "Friday,
      // suppose I wore boots, ...") asks about the day ahead, whichever
      // clause holds the weekday.
      const start = before(".?!;");
      const end = after(sentenceStop);
      const sentence = question.slice(start, end);
      // The hypothetical test is scoped to the clauses (clausesOf, the same
      // model as hypotheticalWear and recordStatement) from the sentence
      // start through the weekday itself, so a conjunction, dash, parenthesis
      // or newline lead counts ("I wore boots last week but what if I wore
      // flats this Friday?") while a musing AFTER a factual weekday ("I wore
      // boots Friday but what if I wore flats?") cannot move it forward; a
      // past weekday clause that is hypothetical never falls through into
      // the multi-clause branches. Every branch also honours the
      // sentence-wide first-person contract of hypotheticalWear. The raw
      // question reaches here for planning (the weather and calendar day of
      // the AI reply), so a musing's weekday points ahead even after an
      // unopened statement ("I wore boots last week, what if I wore flats
      // for my meeting this Friday?"). The Record day is taken from
      // recordStatement's factual prefix, which never holds an opener, so
      // the local scan cannot move a record forward.
      const openedBefore = () =>
        clausesOf(question.slice(start, pos)).some((c) => hypothetical.test(c));
      // Tense is judged on the weekday's own clause under the clausesOf model,
      // so a dash, parenthesis, newline or conjunction lead after the weekday
      // ("this Friday - what if I wore flats?") starts a new clause and its
      // verb cannot mark the weekday as past.
      const weekdayClause =
        question.slice(before(".?!;,\n"), pos) +
        (clausesOf(question.slice(pos, after(clauseStop)))[0] ?? "");
      const clausePast = past.test(weekdayClause);
      let isPast = clausePast && !openedBefore() && !hypotheticalWear(sentence);
      // The multi-clause branches use the same clausesOf boundary as the
      // tense test, so a newline splits a clause here too ("Friday\nI wore
      // boots"): gate on either separator, not the comma alone.
      if (!clausePast && /[,\n]/.test(question)) {
        // A contrast that introduces the weekday itself (", but this Friday -
        // what if ...", ", but on this Friday ...", ", but Friday ...") opens
        // a new planning clause, not another item of the list, when a request
        // or hypothetical follows the weekday; "I wore boots, but this Friday
        // only" restricts the fact and stays a statement. A contrast AFTER
        // the weekday ("boots this Friday but what if ...") leaves the list
        // factual. Shared by both arms so "this Friday" and a bare "Friday"
        // read the same sentence alike. "but for Friday" opens the same
        // contrast. A "<day> only" restriction in the weekday's own clause
        // keeps the fact even when a separate request follows ("..., but
        // Friday only, what about boots for the weekend?"), and a contracted
        // future ("but this Friday it'll be too cold") is a planning cue
        // like the full modal.
        const contrastClauses = clausesOf(question.slice(pos, end));
        const contrasted =
          /^\s*but(?:\s+(?:on|for))?\s*$/i.test(
            question.slice(before(".?!;,\n"), pos),
          ) &&
          // The restriction is judged on the weekday's own clause under the
          // clausesOf model, as weekdayClause is, so a dash, parenthesis or
          // conjunction lead ("but Friday only — what if ...") cannot hide
          // it. The contraction counts in that clause alone ("but Friday
          // it'll be too cold"), or in the next one when the weekday stands
          // alone before a comma or newline ("but Friday, it'll be too
          // cold"); a later clause with its own time ("but Friday was the
          // only day, I'll switch to boots next week") does not reach back
          // to the weekday.
          !/^(?:this\s+)?\w+\s+only\s*$/i.test(
            clausesOf(question.slice(pos, after(clauseStop)))[0] ?? "",
          ) &&
          contrastClauses.some(
            (c, index) =>
              asked.test(stripNonCues(c)) ||
              hypothetical.test(c) ||
              ((index === 0 ||
                (index === 1 &&
                  /^(?:this\s+)?\w+\s*$/i.test(contrastClauses[0] ?? ""))) &&
                /['’]ll\b/i.test(c)),
          );
        if (modifier === "this") {
          // Earlier clauses (clausesOf, so a conjunction or dash lead splits
          // too); the weekday's clause is excluded. A hypothetical opener at
          // or ahead of the past verb ("Suppose I wore boots, jacket this
          // Friday?", "Suppose, for the show, I wore ...", "I wore boots but
          // what if I wore flats, this Friday?") makes the list a question,
          // not a statement.
          const lead = clausesOf(question.slice(start, before(".?!;,\n")));
          let verb = lead.length - 1;
          while (verb >= 0 && !past.test(lead[verb])) verb--;
          const listed =
            verb >= 0 &&
            !(
              firstPersonPast.test(question.slice(pos, end)) &&
              hypotheticalWear(sentence)
            ) &&
            !anchor.test(lead[verb]) &&
            !openedBefore() &&
            !lead.slice(verb + 1).some((c) => request.test(stripNonCues(c))) &&
            !contrasted &&
            !request.test(stripNonCues(weekdayClause));
          // Later clauses: the first past clause must be a direct statement,
          // with no request opening in the weekday clause, in a clause between,
          // or ahead of the past verb itself ("I wore my new outfit" is a
          // statement; "what about what I wore" is not), and no hypothetical
          // opener anywhere from the sentence start through the past clause
          // ("This Friday, suppose, for the show, I wore boots, which dress
          // ..."; "Suppose this Friday, I wore ..."). "If I remember
          // correctly I wore ..." qualifies the memory, not the wearing.
          const tail = clausesOf(question.slice(pos, end)).slice(1);
          // Prefer the first supported first-person past form ("I wore",
          // "I was wearing", "I have worn") before the third-person fallback,
          // so a later comparison clause cannot override a direct statement.
          // A clause with its own time anchor ("I was wearing last week")
          // describes that time, so it is skipped in favour of a later
          // unanchored statement ("..., I wore boots"). With no unanchored
          // first-person clause, the first first-person clause still takes
          // precedence over a third-person comparison ("the dress she wore,
          // or the boots I wore last week?"), so its anchor is seen below.
          const mine = tail.findIndex(
            (c) => !anchor.test(c) && firstPersonPast.test(c),
          );
          const firstPerson =
            mine >= 0 ? mine : tail.findIndex((c) => firstPersonPast.test(c));
          const told =
            firstPerson >= 0
              ? firstPerson
              : tail.findIndex((c) => past.test(c));
          const direct =
            told >= 0 &&
            !hypotheticalWear(sentence) &&
            !cued.test(stripNonCues(weekdayClause)) &&
            !anchor.test(tail[told]) &&
            !tail.slice(0, told).some((c) => asked.test(stripNonCues(c))) &&
            !openedBefore() &&
            !tail.slice(0, told + 1).some((c) => hypothetical.test(c)) &&
            !asked.test(
              stripNonCues(
                tail[told].slice(
                  0,
                  tail[told].search(firstPerson >= 0 ? firstPersonPast : past),
                ),
              ),
            );
          isPast =
            (listed || direct) &&
            !modal.test(question.slice(listed ? start : pos, end));
        } else {
          // A bare weekday ("..., what if I wore flats, Friday?") belongs to
          // the musing when an opener leads it, so the local scan applies
          // here too; hypotheticalWear alone is false for an unopened
          // first-person statement earlier in the sentence. The past clause
          // that describes the weekday is the nearest one under the clausesOf
          // model: the first after it ("Friday\nI wore boots"), else the last
          // before it ("I wore jeans, boots on Friday"). As in the "this
          // <day>" branches, a clause with its own time anchor describes that
          // time instead ("Job interview Friday\nLast time I wore my grey
          // suit" asks about the interview ahead), and never shadows an
          // unanchored one: the first unanchored past clause after the
          // weekday counts unless a hypothetical opener leads up to it
          // ("Friday, last week I wore jeans, I wore boots"; "Friday, instead
          // of the dress she wore last week, I wore jeans"), else the last
          // past clause before it when that one is unanchored and not
          // contrasted against the weekday ("I wore jeans, boots on Friday,
          // I wore flats last week").
          const tail = clausesOf(question.slice(pos, end)).slice(1);
          // As in the "this <day>" arm, prefer the first unanchored
          // first-person clause, then any first-person clause, before a
          // third-person fallback, so a comparison ("..., I wore my navy suit
          // last week, she wore a dress") cannot decide for an anchored
          // first-person statement.
          const mine = tail.findIndex(
            (c) => !anchor.test(c) && firstPersonPast.test(c),
          );
          const firstPerson =
            mine >= 0 ? mine : tail.findIndex((c) => firstPersonPast.test(c));
          const tailPast =
            firstPerson >= 0
              ? firstPerson
              : tail.findIndex((c) => past.test(c) && !anchor.test(c));
          const lead = clausesOf(question.slice(start, before(".?!;,\n")));
          let verb = lead.length - 1;
          while (verb >= 0 && !past.test(lead[verb])) verb--;
          // Same statement rule as `direct` in the "this <day>" arm: the
          // unanchored clause counts only when no request cue opens a clause
          // between, or the clause itself ahead of its past verb ("suggest a
          // top for the skirt I wore", "what about what I wore" are requests,
          // not statements). The prefix is cut at the verb that chose the
          // clause, so an earlier third-person verb ("the coat she wore is
          // why I need ... what I wore") cannot hide the cues. A request cue
          // in the weekday clause itself vetoes too ("Suggest an outfit for
          // Friday, I wore jeans", "I need an outfit for Friday, like the
          // dress she wore", "What about Friday, I wore jeans all week?"):
          // the tail excludes that clause, so no other scan can see it. A
          // Only a request FRAMING counts (`bareCue`, module scope, shared
          // with recordStatement). A declarative use of a cue word ("I think
          // Friday", "Something came up Friday", "Who knew Friday", "the art
          // show on Friday"), a subordinator anywhere in the clause ("When I
          // got home Friday", "Then when I got home Friday", "On Friday when
          // I got home") or the bare noun "outfit" ("Outfit Friday, I wore
          // jeans") describes the day rather than asking about it, so none
          // of them count here.
          const weekdayCues = stripNonCues(weekdayClause);
          const tailDirect =
            tailPast >= 0 &&
            !anchor.test(tail[tailPast]) &&
            !bareCue.test(weekdayCues) &&
            !tail.slice(0, tailPast).some((c) => asked.test(stripNonCues(c))) &&
            !tail.slice(0, tailPast + 1).some((c) => hypothetical.test(c)) &&
            !asked.test(
              stripNonCues(
                tail[tailPast].slice(
                  0,
                  tail[tailPast].search(
                    firstPerson >= 0 ? firstPersonPast : past,
                  ),
                ),
              ),
            );
          // The request framing in the weekday clause vetoes the earlier
          // clause too ("I wore jeans, I need an outfit for Friday", "I wore
          // jeans, what about Friday?"), as `listed` does in the "this <day>"
          // arm.
          const described =
            tailDirect ||
            (!contrasted &&
              !bareCue.test(weekdayCues) &&
              verb >= 0 &&
              !anchor.test(lead[verb]));
          isPast =
            past.test(sentence) &&
            described &&
            !modal.test(sentence) &&
            !openedBefore() &&
            !hypotheticalWear(sentence);
        }
      }
      if (isPast && offset) offset -= 7;
    }
  }
  return date(offset, now);
}
// Day for "what did I wear / was I wearing <day>?" lookups.
export const wornLookupDay = (question: string, now = new Date()) =>
  requestedDay(question, now, true);
// The recent turns replayed to the model as conversation history.
export const chatHistory = (
  messages: { text: string; localOnly?: boolean; external?: boolean }[] = [],
) => messages.filter((m) => !m.localOnly).slice(-2);
// Whether a reply must be stored as derived from third-party event data.
export const replyExternal = (
  ctx: { events: unknown[] },
  history: { external?: boolean }[] = [],
) => ctx.events.length > 0 || history.some((m) => m.external);
export const needsContext = (question: string) =>
  /weather|wear|outfit|meeting|event|\b(?:today|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i.test(
    question,
  );
export const rememberable = (
  question: string,
  memory: string,
  ctx: { events: unknown[] },
  history: { external?: boolean }[] = [],
  // Event titles are third-party text; never persist model output that saw them,
  // this turn or through a replayed reply that was built from them.
) =>
  !!memory &&
  !ctx.events.length &&
  !history.some((m) => m.external) &&
  /\b(i|my|remember)\b/i.test(question);
export async function deviceCity(position?: GeolocationPosition) {
  if (typeof navigator === "undefined" || !navigator.geolocation) return "";
  try {
    const p =
      position ??
      (await new Promise<GeolocationPosition>((ok, no) =>
        navigator.geolocation.getCurrentPosition(ok, no, { timeout: 6000 }),
      ));
    const lat = Number(p.coords.latitude.toFixed(2));
    const lon = Number(p.coords.longitude.toFixed(2));
    const cacheKey = `clad.weatherCity.${lat},${lon}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) return cached;
    const response = await fetch(
      "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
        lat +
        "&longitude=" +
        lon +
        "&localityLanguage=en",
      { signal: AbortSignal.timeout(5000) },
    );
    if (!response.ok) return "";
    const place = await response.json();
    const name =
      place.city || place.locality || place.principalSubdivision || "";
    if (name) localStorage.setItem(cacheKey, name);
    return name;
  } catch {
    return "";
  }
}
export async function weatherLocation(
  geo: boolean,
  city: string,
  signal?: AbortSignal,
) {
  if (geo) {
    const position = await new Promise<GeolocationPosition>((ok, no) =>
      navigator.geolocation.getCurrentPosition(ok, no, {
        timeout: 6000,
        maximumAge: 60000,
      }),
    );
    return {
      lat: position.coords.latitude,
      lon: position.coords.longitude,
      position,
      city,
    };
  }
  const response = await fetch(
    "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
      encodeURIComponent(city.trim()),
    { signal },
  );
  const match = (await response.json()).results?.[0];
  if (!match) throw new Error("City unavailable");
  return {
    lat: Number(match.latitude),
    lon: Number(match.longitude),
    city: match.name || city,
    position: undefined,
  };
}

export type CalendarEvent = { title: string; hour: string; hint: string };
export async function context(d: Data, day: string, demo: boolean) {
  const conditions: string[] = [],
    events: CalendarEvent[] = [];
  if (demo)
    return {
      weather: "64°F · Partly cloudy",
      events: [{ title: "Lunch", hour: "", hint: "" }],
    };
  let place = d.geo ? d.weatherCity || "" : d.city;
  if (d.city || d.geo)
    try {
      const { lat, lon, position, city } = await weatherLocation(d.geo, d.city);
      place = position ? await deviceCity(position) : city;
      const r = await (
        await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
            lat.toFixed(2) +
            "&longitude=" +
            lon.toFixed(2) +
            "&hourly=temperature_2m,precipitation_probability&temperature_unit=fahrenheit&timezone=auto&start_date=" +
            day +
            "&end_date=" +
            day,
        )
      ).json();
      for (const h of [8, 13, 19])
        conditions.push(
          h +
            "h " +
            Math.round(r.hourly.temperature_2m[h]) +
            "°F " +
            r.hourly.precipitation_probability[h] +
            "% rain",
        );
    } catch {
      conditions.push("Forecast unavailable");
    }
  let status = "";
  try {
    const r = await api("events", bounds(day));
    if (!r.connected) status = "Calendar disconnected";
    for (const ev of r.events) {
      const kind = ev.title.match(
        /lunch|wedding|gala|gym|workout|conference|banquet|meeting|office|interview|client|party|flight|concert|reception|dinner|brunch|presentation|outdoor|ceremony|date night/i,
      )?.[0];
      const hint = ev.hint.match(
        /black tie|white tie|semi.formal|business casual|business formal|cocktail attire|smart casual|casual attire|formal attire|formal|casual/i,
      )?.[0];
      if (kind || hint)
        events.push({
          title: ev.title.replace(/[^a-z0-9 ,.&'-]/gi, "").trim(),
          hour: ev.time ? new Date(ev.time).getHours() + "h" : "",
          hint: hint || "",
        });
    }
  } catch {
    status = "Reconnect calendar";
  }
  return { weather: conditions.join(" · "), events, status, place };
}
export const lookup = (items: Item[], ids: string[]) =>
  ids.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i);
export function relevant(d: Data, text: string) {
  const words = text
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 2);
  const score = (i: Item) =>
    words.filter((w) =>
      (i.name + " " + i.detail + " " + i.cat).toLowerCase().includes(w),
    ).length;
  const scores = new Map(d.items.map((i) => [i, score(i)] as const));
  const sorted = [...d.items].sort((a, b) => scores.get(b)! - scores.get(a)!);
  const counts = new Map<string, number>();
  return sorted.filter((i) => {
    const cat = i.cat;
    const n = counts.get(cat) || 0;
    counts.set(cat, n + 1);
    return n < 5;
  });
}
export async function style(
  d: Data,
  text: string,
  day: string,
  ai: AI,
  ctx: Awaited<ReturnType<typeof context>>,
  sel: string[],
  history: string[] = [],
) {
  const items = relevant(
    d,
    text + " " + ctx.events.map((e) => e.title + " " + e.hint).join(" "),
  );
  for (const i of lookup(d.items, sel)) if (!items.includes(i)) items.push(i);
  const candidates = items.map(({ id, name, cat, detail }) => ({
    id,
    name,
    cat,
    detail,
  }));
  const notes = d.notes
    .filter((n) =>
      n.source.startsWith("Pattern:")
        ? items.some((i) => n.source === "Pattern:" + i.id)
        : /wear|outfit|look|style|match|pair|prefer|goes with|suggest|dress|recommend/i.test(
            text,
          ),
    )
    .slice(-20)
    .map((n) => ({ rule: n.text, inferred: n.source.startsWith("Pattern:") }));
  const r = await ai("style", {
    text,
    day,
    history,
    weather: ctx.weather,
    events: ctx.events,
    candidates,
    notes,
    current: sel,
  });
  const looks: string[][] = r.looks.filter(
    (ids: string[]) =>
      ids.length &&
      new Set(ids).size === ids.length &&
      lookup(items, ids).length === ids.length,
  );
  return { ...r, looks } as {
    text: string;
    looks: string[][];
    memory: string;
    day: string;
    wear: string[];
  };
}
export type AI = (
  task: string,
  context: unknown,
  images?: string[],
) => Promise<any>;
export async function renderLook(
  d: Data,
  ids: string[],
  ai: AI,
  resize = small,
  previousFix = "",
) {
  const pieces = lookup(d.items, ids),
    refs = d.refs.filter(Boolean).slice(0, Math.max(1, 15 - pieces.length));
  if (!refs.length || !d.refs[0])
    throw Error("Add a front photo in Settings before trying on.");
  if (pieces.length > 14)
    throw Error(
      "Use up to 14 pieces per preview. You can still save this outfit.",
    );
  const extra = pieces
    .flatMap((piece, index) =>
      piece.pics.slice(1).map((src) => ({ index, src })),
    )
    .slice(0, 15 - refs.length - pieces.length);
  const images = await Promise.all(
    [...refs, ...pieces.map((i) => i.pics[0]), ...extra.map((x) => x.src)].map(
      resize,
    ),
  );
  const info = {
    personReferences: refs.length,
    garments: pieces.map((i) => i.name),
    additionalDetailViewsInOrder: extra.map((x) => pieces[x.index].name),
  };
  // Only retry a mismatch once. Keep the last render available for human review.
  async function attempt(fix: string) {
    const { image } = await ai("render", { ...info, fix }, images);
    const verdict = await ai("judge", info, [await resize(image), ...images]);
    return {
      image: image as string,
      pass: verdict.pass,
      fix: String(verdict.fix ?? "").trim(),
    };
  }
  const first = await attempt(previousFix);
  if (first.pass) return first.image;
  const second = await attempt(first.fix);
  if (second.pass) return second.image;
  return {
    image: second.image,
    warning:
      second.fix || "Some details may differ from your reference photos.",
  };
}
