import { sheetOf, tidy } from "./parse";
import type { Brief, Combatant, CombatPanel, LedgerRecord, RecordKind } from "./types";

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const bare = (s: string) => clean(s.replace(/[[\]]/g, ""));
const DONE = /^(CLOSED|COMPLETED|FAILED|ABANDONED|SUPERSEDED|INVALIDATED|resolved)\b/i;
/** How a page of the Bingo Book ends. */
const STRUCK = /^(?:struck|taken off|crossed out|removed|withdrawn|lifted|cancell?ed|pardoned|paid|collected|claimed|none|dead)\b/i;
/** The stages the card gives a story quest. */
const STAGE = /\b(dormant|eligible|open|advanced|active|closed|completed|failed|blocked|diverged|superseded|changed|prevented)\b/i;

/** "old → new (cause)" → the new state and its cause. */
export function change(text: string): { state: string; cause: string } {
  const m = clean(text).match(/^(.*?)(?:[ \t]*\(([^()]*(?:\([^()]*\)[^()]*)*)\))?$/)!;
  return { state: clean(m[1]!.split("→").at(-1)!), cause: clean(m[2] ?? "") };
}

const make = (kind: RecordKind, id: string, who: string, text: string): LedgerRecord | null => {
  const c = change(text);
  return c.state || c.cause ? { key: `${kind}:${id}:${who}`.toLowerCase(), kind, id, who, ...c, day: "", turn: 0, open: !DONE.test(c.state) } : null;
};

/** One change from a [LEDGER] line, in the campaign ledger's ID formats. Null when it isn't a tracked record. */
export function parseRecord(item: string): LedgerRecord | null {
  let m: RegExpMatchArray | null;
  if ((m = item.match(/^(#[78]\d{6})\b[: ]*(.*)$/))) return make("mission", m[1]!, "", m[2]!);
  if ((m = item.match(/^((?:Q|OP)-[A-Z][\w-]*?-\d+)\b[: ]*(.*)$/i))) return make(/^q/i.test(m[1]!) ? "undertaking" : "operation", m[1]!.toUpperCase(), "", m[2]!);
  if ((m = item.match(/^(K-\d+)[ \t]*([^:→]*):[ \t]*(.+)$/i))) return make("knowledge", m[1]!.toUpperCase(), bare(m[2]!), m[3]!);
  if ((m = item.match(/^R[ \t]+\[?([^→\]]+?)\]?[ \t]*→[ \t]*\[?([^:\]]+?)\]?:[ \t]*(.+)$/))) return make("bond", bare(m[1]!), bare(m[2]!), m[3]!);
  if ((m = item.match(/^NPC[ \t]+\[?([^:\]]+)\]?:[ \t]*(.+)$/))) return make("person", bare(m[1]!), "", m[2]!);
  if ((m = item.match(/^Contract:[ \t]*(.+?)[ \t]+((?:Unknown|Tolerated|Recogni[sz]ed|Trusted|Honou?red)\b.*)$/i))) return make("contract", bare(m[1]!), "", m[2]!);
  if ((m = item.match(/^Bloodline:[ \t]*(\S+)[ \t]+(.+)$/i))) return make("bloodline", bare(m[1]!), "", m[2]!);
  return bountyOf(item);
}

const NAMED = String.raw`(?!Day\b)\p{Lu}[\p{L}'’-]*(?: (?!Day\b)\p{Lu}[\p{L}'’-]*)*`;
/** A price in ryō. */
export const PRICE = /(\d[\d,. ]*\d|\d)[ \t]*(million|thousand|k\b|m\b)?[ \t]*ry[oō]/i;
const PAID_FIRST = new RegExp(`^Bounty:?\\s+(?:none\\s*→\\s*)?(\\d[^(]*?ry[oō])\\s+(?:each\\s+)?(?:on|for)\\s+(${NAMED})(.*)$`, "u");
const NAME_FIRST = new RegExp(`^(${NAMED}?)(?:['’]s)? (?:[Bb]ounty|Bingo Book(?: entry| page)?):\\s*(.+)$`, "u");
const NO_COLON = new RegExp(`^Bounty:?\\s+(?!(?:None|Paid|Collected|Claimed|Offered|New|Nothing|[SABCDE]-(?:rank|class))\\b)(${NAMED})\\s*[,—–-]?\\s+(?=.*\\d)(.+)$`, "u");
/**
 * An entry of the Bingo Book, in the form the tracker asks for or the ones an
 * AI makes up: "Bounty on Sora: 5,000,000 ryō (Konoha)". Without a name it is
 * the player's own, and `id` stays empty.
 */
function bountyOf(item: string): LedgerRecord | null {
  let payer = "";
  const text = item.replace(/^(?:Bingo Book|Bount(?:y|ies))(?: (?:entry|page|listing|poster))?(?: \(([^)]*)\))?(?=[\s:])/i, (_, by?: string) => { payer = by ?? ""; return "Bounty"; })
    .replace(/^(\p{Lu}[\p{L}' ’-]*?)(?:['’]s)? [Bb]ounty (?=(?:placed |put |set |posted )?on )/u, (_, by: string) => { payer = /^(?:an?|the|new)$/i.test(by) ? "" : by; return "Bounty "; })
    .replace(/^Bounty:? (?:(?:placed|put|set|posted) )?(?:on|for|against) /i, "Bounty ");
  const ryo = (state: string) => (PRICE.test(state) ? state : state.replace(/\d[\d,.]*(?:[ \t]*(?:million|thousand)\b|(?<=\d[\d,.]{3,}))/i, "$& ryō"));
  const entry = (id: string, state: string): LedgerRecord | null => {
    const r = make("bounty", bare(id), "", ryo(state));
    return r && { ...r, open: r.open && !STRUCK.test(r.state), cause: payer && !/\bby:/i.test(r.cause) ? [r.cause, `By: ${payer}`].filter(Boolean).join("; ") : r.cause };
  };
  let m: RegExpMatchArray | null;
  if ((m = text.match(/^Bounty:?[ \t]+\[?([^:\]→(]+)\]?:[ \t]*(.+)$/))) return entry(m[1]!, m[2]!);
  if ((m = text.match(PAID_FIRST))) return entry(m[2]!, m[1]! + m[3]!);
  if ((m = text.match(NAME_FIRST) ?? text.match(NO_COLON))) return entry(m[1]!, m[2]!);
  if ((m = text.match(/^Bounty:[ \t]*(.+)$/)) && PRICE.test(ryo(m[1]!))) return entry("", m[1]!);
  return null;
}

const WANTED = /\bbount(?:y|ies)\b(?! hunt)|\bbingo book\b|\bprice on (?:\S+ )?heads?\b/i, MONEY = new RegExp(`${PRICE.source}|\\b(?:million|thousand) ry[oō]`, "i");
const ON_SOMEBODY = /\b(?:[Bb]ount(?:y|ies)|[Pp]rices?)\b[^.!?\n]{0,40}\bon (?:you|your|his|her|their|all|each|every|\p{Lu}\p{L}*)(?!\p{L})/u;
/** How far apart the bounty and the sum may stand. */
const NEAR = 160;
/** What a reply says about a price on somebody, in its own words. */
export function pricesIn(prose: string): string[] {
  return prose.split(/\n+/).flatMap((par) => {
    const word = WANTED.exec(par), sums = word ? [...par.matchAll(new RegExp(MONEY.source, "gi"))].filter((x) => Math.abs(x.index - word.index) < NEAR) : [], put = ON_SOMEBODY.exec(par);
    const hits = word && sums[0] ? [word, sums[0]] : put ? [put] : [];
    if (!hits.length) return [];
    const from = Math.min(...hits.map((x) => x.index)), to = Math.max(...hits.map((x) => x.index + x[0].length));
    const start = [...par.slice(0, from).matchAll(/[.!?]["”’']?\s+/g)].at(-1), end = /[.!?]/.exec(par.slice(to));
    return [cut(clean(par.slice(start ? start.index + start[0].length : 0, end ? to + end.index + 1 : undefined)).replace(/^["“”*]+|["“”*]+$/g, ""), 240)];
  });
}

const LABEL = /(?:^|[;|,.]\s*)(task|objective|client|where|destination|route|due|deadline|pay|payout|reward|squad|team)\s*:\s*/gi;
const PART: Record<string, "task" | "client" | "place" | "due" | "pay" | "squad"> = {
  task: "task", objective: "task", client: "client", where: "place", destination: "place", route: "place", due: "due", deadline: "due", pay: "pay", payout: "pay", reward: "pay", squad: "squad", team: "squad",
};
const UNSAID = /^(?:[-–—.…?\s]*|none|unknown|n\/a|not (?:yet )?(?:said|stated|given|known|set|agreed)|unstated|nobody has said)\.?$/i;
const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);
/** "Task: take him to the coast; Client: a salt merchant; Due: Day 12" → its parts. Null when it isn't written that way. */
export function briefOf(text: string): Partial<Brief> | null {
  const at = [...text.matchAll(LABEL)];
  if (!at.some((m) => PART[m[1]!.toLowerCase()] === "task") && at.length < 2) return null;
  const out: Partial<Brief> = {};
  at.forEach((m, i) => {
    const part = PART[m[1]!.toLowerCase()]!, said = clean(text.slice(m.index + m[0].length, at[i + 1]?.index)).replace(/[;|,\s]+$/, "");
    if (!UNSAID.test(said)) out[part] ??= cut(part === "task" ? said.charAt(0).toUpperCase() + said.slice(1) : said.replace(/\.$/, ""), part === "task" ? 320 : 120);
  });
  return Object.keys(out).length ? out : null;
}

/** The same, written back out. */
export const briefText = (b: Brief, safe = (s: string) => s): string =>
  ([["Task", b.task], ["Client", b.client], ["Where", b.place], ["Due", b.due], ["Pay", b.pay], ["Squad", b.squad]] as const).filter(([, v]) => v).map(([k, v]) => `${k}: ${safe(v!)}`).join("; ");

/** "Toads — Recognised — Gamakichi, Gamabunta — owes them a feast" from a save's own list of contracts. */
function contractOf(entry: string): LedgerRecord | null {
  const m = entry.match(/(?<=[\s:|—,(])(Unknown|Tolerated|Recogni[sz]ed|Trusted|Honou?red)\b\)?/i);
  if (!m) return null;
  // Cut the separators off by hand: a pattern for them would hang on a long run of dashes.
  const cut = (s: string) => { let end = s.length; while (end && /[\s:|—,(]/.test(s[end - 1]!)) end--; return s.slice(0, end); };
  const r = make("contract", bare(cut(cut(entry.slice(0, m.index)).replace(/(?<=[\s:|—,(])standing$/i, "")).replace(/^clan:\s*/i, "")), "", m[1]!);
  if (!r?.id) return null;
  const [met = "", ...owed] = entry.slice(m.index! + m[0].length).split(/\s+—\s+|\s*\|\s*/).map(clean).slice(1);
  const said = (x: string) => (/^(?:none|no debts?|nothing|nobody|n\/a|-)\b/i.test(x) ? "" : x);
  return { ...r, met: said(met.replace(/^(?:members )?met:?\s*/i, "")).split(/,\s*|\s+and\s+/).map(bare).filter(Boolean), owed: said(owed.join(" — ").replace(/^debts?(?: or promises)?:\s*/i, "")) };
}

/** The contract each entry of the sheet line holds, if any. They come after "Contracts:", between the jutsu and the bloodline. */
export function contractEntries(entries: string[]): Array<LedgerRecord | null> {
  let on = false;
  return entries.map((e, i) => {
    if (i % 2) return null;
    if (/\bContracts:/i.test(e)) on = true;
    else if (/^[\s\-•*[]*(?:bloodline|every style|styles?|stats?)\b/i.test(e)) on = false;
    return on ? contractOf(bare(e.replace(/^.*\bContracts:/i, "")).replace(/^[\-•* ]+/, "")) : null;
  });
}
/** Changes on one ledger line. The separator is " · ". */
export const splitLedger = (text: string) => tidy(text).split(" · ").map(clean).filter(Boolean);

const GONE = /\b(?:dead|died|killed|slain|deceased|executed)\b/i, NOT_GONE = /\b(?:not|never|nearly|almost|believed|presumed|thought|left for)\s+(?:be\s+)?(?:dead|died|killed|slain|deceased|executed)\b/i;
/** Whether the ledger's line on somebody says they are dead. */
export const isGone = (state: string) => GONE.test(state) && !NOT_GONE.test(state);

const NAMES = new RegExp(`^${NAMED}(?:(?:, and |, | and | & )${NAMED})*`, "u"), EACH = new RegExp(NAMED, "gu");
/** What follows a name when the entry says outright that they died. "killed Zabuza" is about somebody else. */
const DIED = /^[\s:,(—–-]*(?:(?:is|are|was|were|has|have|had|both|all) )*(?:dead|died|slain|deceased|perished|fell in battle|(?:executed|murdered|killed)(?=\s*(?:$|[.,;:()—–-])| (?:by|in|at|on|during|when|while|for|with|as|near|outside|protecting|defending|saving|before|after|Day)\b))(?!\p{L}| (?:down|out|away|tired|set|drunk|last|asleep|serious|silent|ahead|even|certain)\b| (?:in|by) canon\b)/u;
const LIVES = /\b(?:lives?|living|alive|surviv\w*|spared|saved|still)\b|\b(?:canon|the books?|the manga)(?: had| has| would have)? (?:kill|buri|end)/i;
const NOBODY = /^(?:nobody|none|no|everyone|everybody|all|neither|both)\b/i;
/**
 * The dead in a save's "Deaths and survivals". The card lists who died in
 * play, with the Day and how, then who lives although the books killed them.
 * So a bare "Ino Yamanaka (Day 20, a stray kunai)" is a death, until the list
 * gets to the survivors. Outside such a `list` somebody has to say so.
 */
function deathsIn(entries: string[], list = true): LedgerRecord[] {
  const out: LedgerRecord[] = [];
  let living = false;
  for (const part of entries.flatMap((x) => x.split(/(?<=\)),\s*(?=\p{Lu})|\.\s+(?=\p{Lu})/u))) {
    const label = part.match(/^(?:(deaths?|died|dead|killed)|surviv\w*|alive|lives?|living|spared)[^:;(]{0,30}:\s*/i);
    if (label) living = !label[1];
    const text = label ? part.slice(label[0].length) : part, who = NOBODY.test(text) ? null : text.match(NAMES)?.[0];
    if (!who) continue;
    const rest = text.slice(who.length), died = DIED.test(rest);
    if (!died && LIVES.test(rest)) living = true;
    const bareName = label ? /^\s*(?:$|[:,(—–-])/.test(rest) : list && /^\s*[:,(—–-].*\bDay \d/.test(rest);
    if (!died && (living || !bareName)) continue;
    const cause = clean(rest.replace(/^[\s:,(—–-]+/, "").replace(/^dead\b[\s:,(—–-]*/, "").replace(/[\s).]+$/, ""));
    for (const [name] of who.matchAll(EACH)) out.push({ ...make("person", name, "", "dead")!, cause });
  }
  return out;
}

const STATED = new RegExp(`^(${NAMED}):\\s*(.+)$`, "u");
/** Who a ledger entry of any other form says has died: "Zabuza died on the bridge", or in the cause of a story quest or a branch, "(Haku lives, Zabuza dead)". */
export function deathsSaid(item: string): LedgerRecord[] {
  const cause = /^#[79]\d{6}/.test(item) ? change(item).cause : "", said = cause ? null : STATED.exec(item), now = said && change(said[2]!);
  const all = cause ? deathsIn([cause, ...cause.split(/[,;]\s*/)], false) : now && isGone(now.state) ? [{ ...make("person", bare(said[1]!), "", "dead")!, cause: now.cause }] : deathsIn([item], false);
  return all.filter((r, i) => all.findIndex((x) => x.key === r.key) === i);
}

/** Records held in a full save's operational state. */
export function saveRecords(save: string): LedgerRecord[] {
  const text = tidy(save);
  const body = text.slice(Math.max(0, text.search(/^\*\*\*/m)));
  const out: LedgerRecord[] = [];
  const add = (r: LedgerRecord | null) => { if (r) out.push(r); };
  const field = (label: string) => (body.match(new RegExp(`^- ${label}:[ \\t]*([\\s\\S]*?)(?=\\r?\\n- [A-Z]|\\r?\\nLEDGER LINES|<shinobi>|===END_SAVE===)`, "mi"))?.[1] ?? "").split(/;|\r?\n|\][ \t]*\[/).map((x) => clean(x.replace(/^[\s\-•*[]+|(?<!\])\]+[ \t]*$/g, ""))).filter((x) => x && !/^none\.?$/i.test(x));
  /** "#7103103: OPEN, Asuma is on his way" */
  const quest = (x: string, otherwise: string, once = false) => {
    const m = x.match(/(#7\d{6})[^:|]*[:|]?[ \t]*([^,|]*)[,|]?[ \t]*(.*)$/);
    if (!m || (once && out.some((r) => r.id === m[1]))) return;
    add({ ...make("mission", m[1]!, "", STAGE.test(m[2]!) ? m[2]!.match(STAGE)![1]!.toUpperCase() : otherwise)!, cause: clean(STAGE.test(m[2]!) ? m[3]! : [m[2], m[3]].filter(Boolean).join(", ")) });
  };
  for (const x of field("Relationship overlay")) add(parseRecord(x));
  for (const x of field("Undertakings")) {
    const f = x.split("|").map(clean);
    if (/^Q-/i.test(f[0]!) && f[2]) add({ ...make("undertaking", f[0]!.toUpperCase(), "", f[4] || f[2])!, cause: f[2] });
  }
  for (const x of field("Faction operations")) {
    const f = x.split("|").map(clean);
    if (/^OP-/i.test(f[0]!) && f[2]) add({ ...make("operation", f[0]!.toUpperCase(), "", f[3] || f[2])!, cause: f[2] });
  }
  for (const x of field("Knowledge items")) {
    const f = x.split("|").map(clean);
    if (/^K-\d+$/i.test(f[0]!) && f[1]) add({ ...make("knowledge", f[0]!.toUpperCase(), "", f[1])!, cause: f[2] ?? "" });
  }
  // "#8000004: on the road, reach the coast, Day 12, Team 7". The entry "last #8 code issued" isn't a mission.
  for (const x of field("Active quests and missions")) {
    const m = x.match(/^(?!last\b)[^#]*(#8\d{6})[^:|]*[:|][ \t]*([^,|]+)[,|]?[ \t]*(.*)$/i);
    if (m) add({ ...make("mission", m[1]!, "", clean(m[2]!))!, cause: clean(m[3]!) });
  }
  // Story quests the character isn't in, ones that can't happen any more, and ones already over.
  for (const x of field("Background quests")) quest(x, "OPEN");
  for (const x of field("Prevented / changed / blocked quests")) quest(x, "SUPERSEDED");
  for (const x of field("Blocked chains")) {
    const [cause = "", gone = ""] = x.split("→");
    quest(cause, "SUPERSEDED", true);
    for (const [code] of gone.matchAll(/#7\d{6}/g)) add({ ...make("mission", code, "", "BLOCKED")!, cause: clean(cause) });
  }
  for (const x of field("Processed IDs")) for (const [code] of x.matchAll(/#7\d{6}/g)) if (!out.some((r) => r.id === code)) add(make("mission", code, "", "CLOSED"));
  for (const r of contractEntries(sheetOf(body)?.entries ?? [])) add(r);
  for (const x of field("NPC state")) {
    const m = x.match(/^([^:|]+):[ \t]*(.+)$/);
    if (m) add(make("person", bare(m[1]!), "", m[2]!.split("|").map(clean).filter(Boolean).slice(0, 2).join(", ")));
  }
  for (const r of deathsIn(field("Deaths and survivals"))) if (!out.some((x) => x.key === r.key && isGone(x.state))) add(r);
  return out;
}

/* ---------- combat panel ---------- */

export const BODY_BANDS = ["down", "failing", "bloodied", "hurt", "scratched", "unhurt"] as const;
export const CHAKRA_BANDS = ["near empty", "strained", "winded", "fresh"] as const;

export function parseCombat(text: string): CombatPanel | null {
  const body = text.match(/###[ \t]*⚔?\uFE0F?[ \t]*COMBAT[ \t]*###[ \t]*\r?\n([\s\S]*?)(?:\r?\n[ \t]*\*\*\*|$)/)?.[1];
  if (!body || /\[Name\]:/.test(body)) return null;
  const out: CombatPanel = { exchange: null, field: "", exits: "", stakes: "", fighters: [] };
  for (const l of body.split(/\r?\n/).map(clean).filter(Boolean)) {
    if (/^Exchange\b/i.test(l)) {
      out.exchange = Number(l.match(/\d+/)?.[0] ?? 0) || null;
      out.field = clean(l.match(/Field:[ \t]*(.*?)(?=[ \t]*·[ \t]*Exits:|$)/i)?.[1] ?? "");
      out.exits = clean(l.match(/Exits:[ \t]*(.*)$/i)?.[1] ?? "");
      continue;
    }
    if (/^Stakes:/i.test(l)) {
      out.stakes = clean(l.replace(/^Stakes:/i, ""));
      continue;
    }
    const m = l.match(/^([^:·[\]]{1,60}):[ \t]*(.+)$/);
    if (!m) continue;
    const f: Combatant = { name: clean(m[1]!), hp: null, chakra: null, body: "", reserve: "", tags: [], notes: [] };
    const pool = (re: RegExp) => { const p = m[2]!.match(re); return p ? { now: Number(p[1]), max: Number(p[2]) } : null; };
    f.hp = pool(/\bHP:?[ \t]*(\d+)[ \t]*\/[ \t]*(\d+)/i);
    f.chakra = pool(/\bChakra:?[ \t]*(\d+)[ \t]*\/[ \t]*(\d+)/i);
    f.tags = [...m[2]!.matchAll(/\[(?:injury|status):([^[\]]+)\]/gi)].map((t) => clean(t[1]!));
    for (const raw of m[2]!.replace(/\[(?:injury|status):[^[\]]*\]/gi, "").split("·").map(clean).filter(Boolean)) {
      const bit = raw.replace(/^(?:body|chakra):?[ \t]+(?=\D)/i, "").toLowerCase();
      if (/^(?:HP|Chakra):?[ \t]*\d/i.test(raw)) continue;
      if (!f.body && (BODY_BANDS as readonly string[]).includes(bit)) f.body = bit;
      else if (!f.reserve && ((CHAKRA_BANDS as readonly string[]).includes(bit) || bit === "unknown")) f.reserve = bit;
      else f.notes.push(raw);
    }
    out.fighters.push(f);
  }
  return out.fighters.length || out.exchange ? out : null;
}
