import { BINGO_TEXT } from "./bingo-info";
import { homeOf, partyOf, samePerson } from "./cast";
import { around, entryOf, holds, now, parts, type Databook, type Page, type Part } from "./people";
import { isGone, PRICE } from "./records";
import type { Header, LedgerRecord, Rank, TrackerState } from "./types";
import { bandOf, villageIn, villageName, type Village } from "./village";
import { isPlayer } from "./witness";
import { asWritten, behind, clockOf, worldOf, type Clock, type World } from "./world";

/**
 * The Bingo Book: who is wanted by now, what for and for how much, as far as
 * the character could read it. A line on the card's ledger outranks the books,
 * and the player's own entry comes from there alone.
 */

interface Entry { name: string; village: Village | null; fame: Part[]; lines: Record<string, Part[]> }
export const LISTED: Entry[] = BINGO_TEXT.trim().split(/^# /m).filter(Boolean).map((block) => {
  const [head = "", ...lines] = block.trim().split("\n"), [name = "", village = "", fame = ""] = head.split("|").map((x) => x.trim());
  return { name, village: village === "none" ? null : (village as Village), fame: fame ? parts(fame) : entryOf(name)?.fame ?? [], lines: Object.fromEntries(lines.map((l) => [l[0]!, parts(l.slice(2))])) };
});

/**
 * What the character gets to read: the posters on any notice board, the book a
 * village gives its chūnin and those above them, or what lies on the counter
 * of a bounty office, which deals in every village's list.
 */
export type Reader = "board" | "book" | "office";
const RANKED = /\b(?:ch[uū]nin|j[oō]nin|anbu|black ops|root|sannin|hunter-nin|(?:ho|kaze|mizu|rai|tsuchi)?kage)\b/i;
export function readerOf(h: Header, journey: TrackerState["journey"] = []): Reader {
  if (bandOf(h)?.struck || journey.some((x) => /\bbounty (?:station|office|exchange)|collection office/i.test(x.path.join(" ")))) return "office";
  const post = h.identity.split(/ — /)[0]!.split("|").slice(3).join("|");
  return RANKED.test(post) && !/\bgenin\b/i.test(post) ? "book" : "board";
}

export interface Wanted {
  name: string;
  you: boolean;
  village: Village | null;
  /** They left their village, so its mark is scratched through. */
  struck: boolean;
  shelf: "wanted" | "market" | "elsewhere" | "off";
  rank: Rank | null;
  /** In ryō, as text. Empty when nobody has named one. */
  price: string;
  by: string;
  crimes: string;
  advice: string;
  company: string;
  note: string;
  dead: boolean;
  /** Why they are crossed out. */
  end: string;
  secret: string;
  /** Techniques the character knows them for. */
  jutsu: string[];
  /** They have a page in the databook. */
  page: boolean;
  here: boolean;
  met: Page["met"];
  /** Killed in this campaign, so there is a price to be claimed. */
  claim: boolean;
  /** More than the character could read. Only for players who asked to see everything. */
  hidden: boolean;
}
export interface BingoBook {
  reader: Reader;
  /** Whose book it is. */
  home: Village | null;
  /** The character lives outside their village. */
  outlaw: boolean;
  /** The player's own entry. */
  you: Wanted | null;
  /** Why no village has listed the player, if the story has said so. */
  unlisted: string;
  /** The story has named a price the ledger doesn't have yet. */
  pending: boolean;
  list: Wanted[];
}

const UNLISTED = /^not (?:yet )?(?:listed|wanted)\b/i;
/** "still listed (alive, seen in the Land of Waves)": only the page's place in the book, not what it says. */
const STILL = /^still (?:listed|wanted)\b/i;
/** Who pays, when a cause is nothing but a name: "(Konoha)". */
const PAYER = /^(?:the )?\p{Lu}[\p{L}'’]*(?: (?:(?:of|the) )*\p{Lu}[\p{L}'’]*)*$/u, UNDERGROUND = /\b(?:underground|black market|akatsuki|root)\b/i;
const payer = (text: string) => (UNDERGROUND.test(text) && text.split(" ").length < 4) || (PAYER.test(text) && (!!villageIn(text) || !!entryOf(text)));
/** Someone pays, and no village or country stands behind it. */
const unofficial = (by: string) => !!by && !villageIn(by) && !/\b(?:land of|alliance|allied|daimy|villages?|(?:ho|kaze|mizu|rai|tsuchi)kage)/i.test(by);
/** "C-rank, 800,000 ryō (For: burning a granary; By: Kirigakure)" */
export function readBounty(r: LedgerRecord): Pick<Wanted, "rank" | "price" | "by" | "crimes"> {
  const p = PRICE.exec(r.state), unit = p?.[2]?.toLowerCase() ?? "", times = unit.startsWith("m") ? 1e6 : unit ? 1e3 : 1;
  // "1,200,000" and "1.200.000" are whole; "1.5 million" isn't.
  const sum = p ? Number(times > 1 && /^\d+[.,]\d+$/.test(p[1]!) ? p[1]!.replace(",", ".") : p[1]!.replace(/[,. ]/g, "")) * times : 0;
  const part = (k: string) => new RegExp(`(?:^|;\\s*)${k}:\\s*([^;]+)`, "i").exec(r.cause)?.[1]?.trim() ?? "", what = part("for"), by = part("by") || (!what && payer(r.cause) ? r.cause : "");
  return { rank: (/\b([SABCDE])-?(?:rank|class)\b/i.exec(r.state)?.[1]?.toUpperCase() as Rank | undefined) ?? null, price: sum > 0 && Number.isFinite(sum) ? Math.round(sum).toLocaleString("en-US") : "", by, crimes: what || (by ? "" : r.cause) };
}

/** The player's own line on the ledger. */
export const ownBounty = (s: TrackerState): LedgerRecord | undefined => s.records.find((r) => r.kind === "bounty" && isPlayer(r.id, s.header?.name ?? ""));

export function bingoOf(s: TrackerState, book: Databook, { sheets = false }: { sheets?: boolean } = {}, w: World = worldOf(s)): BingoBook {
  const h = s.header;
  if (!h) return { reader: "board", home: null, outlaw: false, you: null, unlisted: "", pending: false, list: [] };
  const clock: Clock = clockOf(s, w), band = bandOf(h), home = band?.village ?? villageIn(h.identity), reader = readerOf(h, s.journey), events = new Map(w.events.map((e) => [e.code, e]));
  const said = s.known.filter((r) => r.kind === "bounty"), used = new Set<LedgerRecord>();
  const pageOf = (name: string) => book.pages.find((p) => p.name === name) ?? book.pages.find((p) => samePerson(p.name, name));
  const about = (name: string, page = pageOf(name)) => ({
    secret: sheets ? page?.secret ?? "" : "", jutsu: page?.jutsu.filter((j) => j.how !== "hidden").slice(0, 4).map((j) => j.name) ?? [], page: !!page, here: page?.tier === "here", met: page?.met ?? null,
  });
  /** What the ledger says of someone comes before what the books say. */
  const told = (x: Wanted, r: LedgerRecord): Wanted => {
    const own = readBounty(r), off = !r.open, still = STILL.test(r.state);
    return { ...x, rank: own.rank ?? x.rank, price: own.price || x.price, by: own.by || x.by, crimes: off || still ? x.crimes : own.crimes || x.crimes, note: own.price && !x.you ? "" : x.note, hidden: false, ...(off ? { shelf: "off" as const, end: x.end || [r.state, r.cause].filter(Boolean).join(": ") } : !x.dead || still ? { dead: false, end: "", shelf: x.shelf === "off" ? "wanted" as const : x.shelf } : {}) };
  };

  const list = LISTED.flatMap((e): Wanted[] => {
    if (isPlayer(e.name, h.name)) return [];
    const at = (k: string) => now(e.lines[k] ?? [], clock)?.text ?? "", where = at("i"), line = said.find((r) => samePerson(r.id, e.name));
    if (line) used.add(line);
    if (!where && !line) return [];
    const listed = where === "*" || (!!home && where.split(", ").includes(home)), market = where === "market", fame = now(e.fame, clock)?.text, public_ = fame === "*" || (fame === "^" && !!home && home === e.village);
    // "there" is for whoever took part in the event, others learn of it only if their village would know.
    const k = [...(e.lines.k ?? [])].reverse().find((p) => holds(p, clock)), aside = !!k && (k.text === home || (k.text === "there" && !!events.get(String(k.from))?.withYou));
    const mayRead = reader === "office" || (listed && (reader === "book" || public_)) || (market && reader === "book" && clock.told(7209102)) || aside;
    if (!mayRead && !sheets && !line) return [];
    const page = pageOf(e.name), row = entryOf(e.name), rank = row && now(row.r, clock), lost = page?.rank === "Dead", dead = page ? page.dead : !!rank?.dead, gone = dead || !!at("e");
    // Only a bounty office crosses out an honest man.
    if (market && gone && reader !== "office" && !line && !sheets) return [];
    const x: Wanted = {
      name: e.name, you: false, village: e.village, // Those a village only fears, "k" or a mere price, still serve their own.
      struck: !market && !e.lines.k && !!e.village, shelf: gone ? "off" : market ? "market" : e.lines.k && !listed ? "elsewhere" : "wanted",
      rank: (at("c") || null) as Rank | null, price: at("p"), by: at("b"), crimes: at("f"), advice: gone || (reader === "board" && !sheets && !aside) ? "" : at("o"), company: at("m"), note: at("n"),
      dead, end: !gone ? "" : dead ? (lost ? page?.last?.cause || "Dead" : rank?.text || "Dead") : at("e"), claim: lost && !!page?.met, hidden: !mayRead && !line, ...about(e.name, page),
    };
    return [line ? told(x, line) : x];
  });

  const made = (r: LedgerRecord, you: boolean): Wanted => {
    const page = you ? undefined : pageOf(r.id), from = you ? home : page?.village ?? homeOf(r.id) ?? null;
    return told({
      name: you ? h.name : page?.name ?? r.id, you, village: from, struck: you ? !!band?.struck : /missing-nin|rogue/i.test(`${page?.rank ?? ""} ${r.state} ${r.cause}`), shelf: page?.dead ? "off" : unofficial(readBounty(r).by) ? "market" : "wanted", rank: null, price: "", by: "", crimes: "", advice: "", company: "", note: "",
      dead: !!page?.dead, end: page?.dead ? page.last?.cause || page.rank || "Dead" : "", claim: page?.rank === "Dead" && !!page.met, hidden: false, ...about(r.id, page),
    }, r);
  };
  for (const r of said) if (!used.has(r) && !isPlayer(r.id, h.name) && !UNLISTED.test(r.state)) list.push(made(r, false));
  const mine = said.find((r) => isPlayer(r.id, h.name)), none = !!mine && UNLISTED.test(mine.state);

  const order = "SABCDE", worth = (x: Wanted) => Number(x.price.replace(/,/g, ""));
  list.sort((a, b) => Number(a.hidden) - Number(b.hidden) || order.indexOf(a.rank ?? "E") - order.indexOf(b.rank ?? "E") || worth(b) - worth(a));
  return { reader, home, outlaw: !!band?.struck, you: mine && !none ? made(mine, true) : null, unlisted: none ? mine.cause : "", pending: unpriced(s).length > 0, list };
}

/** What the story has said of a price that isn't on the ledger. Talk of one that is there asks for nothing. */
function unpriced(s: TrackerState): TrackerState["priced"] {
  const sum = (text: string) => readBounty({ state: text, cause: "" } as LedgerRecord).price, there = new Set(s.records.filter((r) => r.kind === "bounty").map((r) => sum(r.state)).filter(Boolean)), mine = !!ownBounty(s);
  return s.priced.filter((x) => { const price = sum(x.text); return price ? !there.has(price) : !mine; });
}

/**
 * People in the book whom the character has met and whom the books have dead by
 * now, where this campaign went another way and the ledger never said how it
 * ended for them.
 */
function unsure(s: TrackerState, h: Header): string[] {
  const met = LISTED.flatMap((e) => {
    const a = s.people.find((x) => x.name === e.name && x.times), grave = entryOf(e.name)?.r.find((p) => p.dead && p.from > 99);
    return a && grave && behind(grave.from, h.token, h.chapter) && !s.records.some((r) => samePerson(r.id, e.name) && (r.kind === "bounty" || (r.kind === "person" && isGone(r.state)))) ? [{ a, from: grave.from }] : [];
  });
  if (!met.length) return [];
  const events = new Map(worldOf(s).events.map((e) => [e.code, e])), here = around(h, partyOf(h.party).names, (s.combat?.fighters ?? []).map((f) => f.name));
  return met.filter(({ a, from }) => { const e = events.get(String(from)); return !!e && e.status !== "now" && (!asWritten(e) || behind(from, a.token, a.chapter)) && !here.some((n) => samePerson(n, a.name)); }).map(({ a }) => a.name);
}

/**
 * For the AI, and only while there is something to keep or to ask: the card has
 * rules for the entry but no place to keep it, so a price would drift from one
 * reply to the next, and one the story names would never reach the book.
 */
export function bountyNote(s: TrackerState): string {
  const h = s.header;
  if (!h) return "";
  const said = unpriced(s), lost = unsure(s, h);
  return [
    said.length ? `BINGO BOOK: the story has named a price on somebody, and the ledger doesn't have it: ${said.map((x) => `“${x.text}”${x.day === null ? "" : ` (Day ${x.day})`}`).join("; ")}. Put it on your next reply's [LEDGER Day N] line. On ${h.name}: Bounty: [amount] ryō (For: what for; By: who pays). On anyone else, their squad included, an entry each by full name: Bounty: [name]: [amount] ryō (For: what for; By: who pays). If the story gave a class, put it before the amount: B-rank, [amount] ryō. If the price is on nobody in particular: Bounty: none.` : ownNote(s, h),
    lost.length ? `STILL IN THE BINGO BOOK: ${lost.join(", ")}. In the original story they are dead by now, and the ledger doesn't say what became of them here. Go by what was played, and put it on your next reply's [LEDGER Day N] line. If they died: Bingo Book [name]: struck off (dead, how). If not: Bingo Book [name]: still listed (alive, where last seen).` : "",
  ].filter(Boolean).join("\n");
}
function ownNote(s: TrackerState, h: Header): string {
  const mine = ownBounty(s);
  if (mine) return mine.open ? `BINGO BOOK: ${h.name}'s entry is on the ledger. When a deed changes it, print the new one there in the same form.` : "";
  const band = bandOf(h);
  if (!band?.struck) return "";
  return `BINGO BOOK: ${h.name} lives outside ${band.village ? villageName(band.village) : "the village"}, and the ledger doesn't say whether anyone has listed them. Put it on your next reply's [LEDGER Day N] line, by the card's own rules (it starts small, and it is often wrong). If a village has listed them: Bingo Book ${h.name}: none → [class]-rank, [price] ryō (For: what they are said to have done; By: who pays). If nobody has: Bingo Book ${h.name}: none → not listed (why), until somebody does.`;
}
