import { shortName } from "../shared/cast";
import { isOn } from "../shared/features";
import type { RippleView } from "../shared/ripples";
import { villageIn } from "../shared/village";
import type { Glimpse, Heard, PlayedScene } from "../shared/world";
import { nationStyle, seal } from "./crest";
import { btn, esc } from "./html";
import { check, empty, fold, head, sentence } from "./parts";
import type { StateMsg, Ui } from "./ui";

/** What is coming, what has happened, and how the world stands because of it. */

const me = (msg: StateMsg) => shortName(msg.view.state.header!.name) || "your character";
const ink = (mark: string, cls: string) => `<i class="nlw-ink k-${cls}" aria-hidden="true">${mark}</i>`;

/* ---------- what is coming ---------- */

const SIZE: Record<string, [string, string]> = { stir: ["Small", "Something small"], wave: ["Large", "Something large"], flood: ["Huge", "Something huge"], "": ["", "Something"] };
/** A leaf off a calendar: how long until it comes, or its place in line when nobody can say. */
function leaf(days: number | null, word: string): string {
  if (days === null) return `<span class="nlw-leaf off"><b>${word}</b></span>`;
  if (days < 1) return `<span class="nlw-leaf"><small>Any</small><b>time</b></span>`;
  const [n, unit] = days < 14 ? [days, "day"] : days < 60 ? [Math.round(days / 7), "week"] : days < 730 ? [Math.round(days / 30), "month"] : [Math.round(days / 365), "year"];
  return `<span class="nlw-leaf"><small>in</small><b class="n">${n}</b><small>${unit}${n === 1 ? "" : "s"}</small></span>`;
}
/** Hints from the books and the player's own ripples in one list, soonest first. What has no day comes after, in the order of the story. */
export function comingUp(msg: StateMsg, ui: Ui): string {
  const hints = isOn(msg.settings, "ahead") ? msg.known.ahead : [], mine = isOn(msg.settings, "road") ? msg.known.road.coming : [], chapter = isOn(msg.settings, "ahead") ? chapterStrip(msg, ui) : "";
  if (!hints.length && !mine.length && !chapter) return "";
  const hint = (x: Glimpse, i: number) => ({ days: x.days, html: `<li>${leaf(x.days, i ? "Then" : "Next")}<div>${x.title ? `<b>${esc(x.title)}</b>` : ""}<p>${esc(x.hint)}</p><small>The original story</small></div></li>` });
  const ripple = (x: RippleView) => ({ days: x.days, html: `<li class="mine k-${x.size || "stir"}">${leaf(x.days, "Some day")}<div><p>${esc(x.text ? sentence(x.text) : `${SIZE[x.size]![1]} is on its way.`)}</p><small>Because of what you changed${SIZE[x.size]![0] ? ` · <em>${SIZE[x.size]![0]}</em>` : ""}</small></div></li>` });
  const rows = [...hints.map(hint), ...mine.map(ripple)], dated = rows.filter((x) => x.days !== null).sort((a, b) => a.days! - b.days!), rest = rows.filter((x) => x.days === null);
  return fold(ui, "ahead", "Coming up", `${chapter}<ol class="nlw-agenda">${[...dated, ...rest].map((x) => x.html).join("")}</ol>
    <p class="nlw-dim nlw-small nlw-hint">Days are estimates, and what you do can change them.</p>${check(msg.settings, "spoilers", "Show their names (spoilers)")}`, dated.length ? `${dated.length} with a date` : "");
}
/** How far the chapter is, a mark for each scene. */
function chapterStrip(msg: StateMsg, ui: Ui): string {
  const c = msg.chapter;
  if (!c) return "";
  const [on = "", ...later] = c.names, fresh = ui.seal?.name === "chapter" && ui.seal.slip === c.chapter && !!c.doors;
  const pips = Array.from({ length: c.of }, (_, i) => `<i class="${c.over || i < c.scene - 1 ? "done" : i === c.scene - 1 ? "on" : ""}"></i>`).join("");
  const ways = c.doors?.map((d) => `<li><span>${esc(sentence(d))}</span>${btn("say", "Try this", { text: `I look for a way in: ${d}.` })}</li>`).join("");
  return `<div class="nlw-chap"><div class="nlw-chap__h"><b>Chapter ${esc(c.label)}</b><span>${c.over ? "Over" : `Scene ${c.scene} of ${c.of}`}</span></div><div class="nlw-chap__p" aria-hidden="true">${pips}</div>
    ${c.over ? `<p>The next chapter begins as the story goes on.</p>` : on ? `<p><b>${esc(on)}</b>${later.length ? `, then ${esc(later.join(", "))}` : ""}</p>` : ""}${c.yours || c.over ? "" : `<p>${esc(sentence(me(msg)))} isn't part of it so far.</p>`}${c.over || c.doors ? "" : btn("doors", "Ways to step in (spoilers)", { chapter: String(c.chapter) })}</div>
    ${ways ? `<details class="nlw-checks nlw-doors${fresh ? " fresh" : ""}"${fresh ? ' tabindex="-1"' : ""} data-fold="doors"${ui.open.doors ?? !msg.settings.spoilers ? " open" : ""}><summary>Ways to step in</summary><ul>${ways}</ul></details>` : ""}`;
}

/* ---------- what has happened ---------- */

const GROUPS = [["", "All"], ["quest", "Quests"], ["word", "Learned"], ["talk", "News"]] as const;
const groupOf = (x: Heard) => (x.kind === "now" || x.kind === "lived" ? "quest" : x.kind);
/** The seal and the line under an entry, by how it came to them. */
const HOW: Record<string, [mark: string, cls: string, words: string]> = {
  "Saw it": ["見", "word", "Saw it"], "Was told": ["聞", "word", "Was told"], "Worked it out": ["考", "word", "Worked it out"], Rumour: ["噂", "rumour", "A rumour"], Suspects: ["疑", "rumour", "Suspects"], Believes: ["信", "word", "Believes"],
  News: ["報", "talk", "News"], "Village talk": ["話", "talk", "Village talk"],
};
const PLAIN = /^(?:closed|done|complete|completed|resolved|)$/i;
const scenes = (list: PlayedScene[]) => `<ul class="nlw-beats">${list.map((x, i) => `${x.chapter === list[i - 1]?.chapter ? "" : `<li class="ch">Chapter ${esc(x.chapter)}</li>`}<li${x.gone ? ` class="gone"` : ""}><b>${esc(x.name)}</b> ${x.gone ? `<span class="nlw-tag">Never happened</span> ` : ""}${esc(x.note)}</li>`).join("")}</ul>`;
const find = (x: Heard) => esc([x.day === null ? "" : `day ${x.day}`, x.title, x.text, x.tag, x.latest ?? "", ...(x.scenes ?? []).flatMap((s) => [s.name, s.note])].join(" ").toLowerCase());
const folded = (ui: Ui, id: string, label: string, inner: string, cls = "nlw-more") => `<details class="${cls}" data-fold="${esc(id)}"${ui.open[id] ? " open" : ""}><summary>${label}</summary>${inner}</details>`;

/** The quest under way, as an open scroll. */
function underWay(x: Heard, ui: Ui): string {
  const all = x.scenes ?? [], now = all.filter((s) => s.chapter === all.at(-1)!.chapter), rest = all.slice(0, all.length - now.length);
  return `<li class="nlw-scroll-j nlw-job" data-search-text="${find(x)}"><div class="nlw-scroll-j__top nlw-card__h"><span class="nlw-rank r-now">今</span><span class="nlw-card__t"><b>${esc(x.title)}</b><small>Under way${x.day === null ? "" : ` since Day ${x.day}`}</small></span>${PLAIN.test(x.tag) || /^(?:open|active|advanced)$/i.test(x.tag) ? "" : `<span class="nlw-tag">${esc(x.tag)}</span>`}</div>
    <div class="nlw-scroll-j__paper"><div><p>${esc(x.text)}</p>${x.latest ? `<p><b>Latest:</b> ${esc(x.latest)}</p>` : ""}${now.length ? scenes(now) : ""}${rest.length ? folded(ui, `played:${x.code}`, `${rest.length} earlier ${rest.length === 1 ? "scene" : "scenes"}`, scenes(rest)) : ""}</div></div></li>`;
}
function entry(x: Heard, ui: Ui): string {
  const quest = x.kind === "lived", [mark, cls, words] = quest ? ["任", "quest", "Quest"] : HOW[x.tag] ?? ["知", "word", x.tag || "Learned"], n = x.scenes?.length ?? 0;
  const line = quest ? `<b>${esc(x.title)}</b>${x.text ? `<p>${esc(x.text)}</p>` : ""}` : `${x.title ? `<b>${esc(x.title)}</b>` : ""}${x.text ? `<p>${esc(x.text)}</p>` : ""}`;
  const state = quest ? (PLAIN.test(x.tag) ? "Quest finished" : `Quest: ${x.tag.toLowerCase()}`) : words;
  return `<li class="nlw-item k-${cls}" data-search-text="${find(x)}">${ink(mark, cls)}<div>${line}${n ? folded(ui, `played:${x.code}`, `${esc(state)} · ${n} ${n === 1 ? "scene" : "scenes"}`, scenes(x.scenes!)) : `<small>${esc(state)}</small>`}</div></li>`;
}
const ago = (day: number, today: number | null) => (today === null ? "" : today === day ? "Today" : today - day === 1 ? "Yesterday" : `${today - day} days ago`);
function byDay(list: Heard[], ui: Ui, today: number | null): string {
  const out: string[] = [];
  for (let i = 0; i < list.length; ) {
    const day = list[i]!.day, same = list.slice(i).findIndex((x) => x.day !== day), end = same < 0 ? list.length : i + same;
    out.push(`<section class="nlw-day"><h4>${day === null ? "Before your story" : `Day ${day}<small>${ago(day, today)}</small>`}</h4><ul>${list.slice(i, end).map((x) => entry(x, ui)).join("")}</ul></section>`);
    i = end;
  }
  return out.join("");
}
/** The fold an old event goes under. Past eras and sandboxes have no arc to name. */
const shelf = (x: Heard) => x.arc || (x.day === null ? "Before your story" : "Earlier days");
/** Days in sight before the rest folds away under its arc. */
const RECENT = 3;
export function happened(msg: StateMsg, ui: Ui): string {
  const all = msg.known.events, today = msg.view.state.header!.day, name = me(msg);
  if (!all.length) return empty(`No news has reached ${name} yet.`);
  const pick = GROUPS.find(([id]) => id === ui.heard)?.[0] ?? "", list = all.filter((x) => !pick || groupOf(x) === pick), now = list.filter((x) => x.kind === "now"), past = list.filter((x) => x.kind !== "now");
  const days = [...new Set(past.map((x) => x.day))].slice(0, RECENT), recent = past.filter((x) => days.includes(x.day)), old = past.filter((x) => !days.includes(x.day));
  const arcs = [...new Set(old.map(shelf))], span = (l: Heard[]) => { const d = l.flatMap((x) => (x.day === null ? [] : [x.day])), a = Math.min(...d), b = Math.max(...d); return !d.length ? "" : a === b ? `Day ${a}` : `Days ${a}–${b}`; };
  const chips = `<div class="nlw-pick" role="group" aria-label="Show">${GROUPS.map(([id, label]) => { const n = all.filter((x) => !id || groupOf(x) === id).length; return n || !id ? `<button type="button" data-act="heard" data-id="${id}" aria-pressed="${id === pick}">${label}<small>${n}</small></button>` : ""; }).join("")}</div>`;
  const search = all.length > 5 ? `<div class="nlw-tools"><input type="search" data-filter aria-label="Search events" placeholder="Find a name, place or day" value="${esc(ui.filter)}"></div><p class="nlw-empty" data-none hidden>Nothing matches.</p>` : "";
  return `${chips}${search}${now.length ? `<ul>${now.map((x) => underWay(x, ui)).join("")}</ul>` : ""}${byDay(recent, ui, today)}
    ${arcs.map((arc) => { const l = old.filter((x) => shelf(x) === arc), id = `arc:${arc}`; return `<details class="nlw-arc" data-fold="${esc(id)}"${ui.open[id] ? " open" : ""}><summary><b>${esc(arc)}</b><span>${[span(l), `${l.length} ${l.length === 1 ? "event" : "events"}`].filter(Boolean).join(" · ")}</span></summary>${byDay(l, ui, today)}</details>`; }).join("")}
    <p class="nlw-dim nlw-small nlw-hint">Only what ${esc(name)} has lived through, learned or could have heard.</p>`;
}

/* ---------- how the world stands ---------- */

const ENDS = { grown: ["大", "Grew"], faded: ["消", "Went quiet"], landed: ["果", "Happened"] } as const;
export function yourMark(msg: StateMsg): string {
  const { changed, arc, coming, came, unseen } = msg.known.road, name = me(msg);
  if (!changed.length && !arc && !coming.length && !came.length && !unseen) return "";
  const item = (mark: string, cls: string, title: string, text: string, under: string) => `<li class="nlw-item k-${cls}">${ink(mark, cls)}<div><b>${esc(title)}</b>${text ? `<p>${esc(text)}</p>` : ""}${under ? `<small>${esc(under)}</small>` : ""}</div></li>`;
  const end = (x: RippleView) => { const [mark, word] = ENDS[x.end as keyof typeof ENDS] ?? ENDS.landed; return item(mark, x.end === "faded" ? "talk" : "came", sentence(x.text || "Something came of it"), x.cause ? sentence(x.cause) : "", [word, x.day === null ? "" : `Day ${x.day}`].filter(Boolean).join(" · ")); };
  return `${head("What you changed")}${arc ? `<p class="nlw-ownarc">The story has an arc of its own now<b>${esc(arc)}</b></p>` : ""}<ul class="nlw-list">${changed.map((c) => item("変", "quest", c.name, "", c.day === null ? "Unlike the original story" : `Unlike the original story since Day ${c.day}`)).join("")}</ul>
    ${came.length || unseen ? `<h4 class="nlw-sub">What came of it</h4><ul class="nlw-list">${came.map(end).join("")}</ul>${unseen ? `<p class="nlw-dim nlw-small nlw-hint">${unseen === 1 ? "One more thing has" : `${unseen} more things have`} come of it where ${esc(name)} couldn't see.</p>` : ""}` : ""}
    ${coming.length ? `<div class="nlw-next"><span><b>${coming.length}</b> more ${coming.length === 1 ? "thing is" : "things are"} on the way</span>${btn("tab", "See Coming up", { tab: "story", sec: "now", to: "ahead" })}</div>` : ""}`;
}
/** "Third Hokage, Hiruzen Sarutobi" is a title and a name; "Nobody. The Third is dead" is an empty seat and why. */
function seat(who: string): { name: string; note: string; vacant: boolean } {
  if (who.startsWith("Nobody")) return { name: "Nobody", note: who.replace(/^Nobody\.?\s*/, ""), vacant: true };
  const cut = who.indexOf(", "), a = cut < 0 ? who : who.slice(0, cut), b = cut < 0 ? "" : who.slice(cut + 2);
  return /kage$/.test(a) && b ? { name: b, note: a, vacant: false } : { name: a, note: sentence(b), vacant: false };
}
export function leaders(msg: StateMsg): string {
  const { seats } = msg.known;
  return seats.length ? `${head("Who leads the villages")}<ul class="nlw-seats">${seats.map((x) => { const v = villageIn(x.village), { name, note, vacant } = seat(x.who); return `<li${vacant ? ' class="vacant"' : ""}${nationStyle(v ? { village: v, struck: false } : null)}><i aria-hidden="true">${v ? seal(v) : ""}</i><div><small>${esc(x.village)}</small><b>${esc(name)}</b>${note ? `<span>${esc(note)}</span>` : ""}</div></li>`; }).join("")}</ul>` : "";
}
