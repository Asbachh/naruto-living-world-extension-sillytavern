import { isOn, type Feature } from "../shared/features";
import { parseRecord, splitLedger } from "../shared/records";
import type { LedgerRecord, RecordKind, TrackerState } from "../shared/types";
import { esc } from "./html";
import { fold, row, sentence } from "./parts";
import type { StateMsg, Ui } from "./ui";

/** The ledger's records as the player reads them: missions, goals, bonds, contracts and the rest. */
/** The header's quest line: title, #code, status. */
export function quest(q: string): string {
  const code = q.match(/#\d+/);
  if (!code) return `<li class="nlw-rec"><b>${esc(q)}</b></li>`;
  const title = q.slice(0, code.index).split("|").map((x) => x.trim()).filter(Boolean).join(" | ");
  const state = q.slice(code.index! + code[0].length).replace(/^[\s|]+/, "").toLowerCase().replace(/^./, (c) => c.toUpperCase());
  return `<li class="nlw-rec"><b>${esc(title)}</b>${state ? `<span class="nlw-tag">${esc(state)}</span>` : ""}<div class="nlw-small nlw-dim">${esc(code[0])}</div></li>`;
}

/** "Day 75", with how long that leaves. */
function dueText(due: string, today: number | null): string {
  const day = due.match(/\bDay (\d+)/i);
  if (!day || today === null) return due;
  const left = Number(day[1]) - today, n = Math.abs(left);
  return `${due} (${left === 0 ? "today" : `${n} ${n === 1 ? "day" : "days"} ${left > 0 ? "left" : "late"}`})`;
}
/** A generated mission: what it's about, for whom, by when, and how it's going. `status` is the header's, for one the ledger hasn't touched. */
export function mission(s: TrackerState, id: string, asked: boolean, r?: LedgerRecord, status = ""): string {
  const named = s.questTitles[id] ?? "", rank = named.match(/\(([DCBAS]-rank)(?: mission)?\)/i), b = s.briefs[id], open = r?.open ?? true;
  const title = (rank ? named.replace(rank[0], "") : named).replace(/\s+/g, " ").trim() || id, state = r?.state ?? status;
  const grade = rank?.[1]![0]!.toUpperCase();
  return `<li class="nlw-scroll-j nlw-job" title="${esc(id)}"><div class="nlw-scroll-j__top nlw-card__h"><span class="nlw-rank${grade ? ` r-${grade}` : ""}">${grade ?? "任"}</span><span class="nlw-card__t"><b>${esc(title)}</b><small>${esc([grade ? `${grade}-rank mission` : "Mission", r?.day ?? ""].filter(Boolean).join(" · "))}</small></span>${state ? `<span class="nlw-tag">${esc(sentence(state.toLowerCase()))}</span>` : ""}</div>
    <div class="nlw-scroll-j__paper"><div>${b?.task ? `<p>${esc(b.task)}</p>` : open ? `<p class="nlw-dim">No description yet.${asked ? " The AI is asked for one in its next reply." : ""}</p>` : ""}
    ${b ? row("Client", b.client ?? "") + row("Where", b.place ?? "") + row("Due", open ? dueText(b.due ?? "", s.header?.day ?? null) : "") + row("Pay", b.pay ?? "") + row("Squad", b.squad ?? "") : ""}${row(open ? "Latest" : "Outcome", sentence(r?.cause ?? ""))}</div></div></li>`;
}

/** What a goal or promise is about: the words it was first written down with, and the latest if they have changed. */
function goal(s: TrackerState, r: LedgerRecord): string {
  const first = s.log.flatMap((l) => splitLedger(l.text).map(parseRecord)).find((x) => x?.key === r.key && x.cause)?.cause ?? r.cause;
  return `<li class="nlw-goal" title="${esc(r.id)}"><i aria-hidden="true">志</i><div><b>${esc(sentence(first || r.id))}</b>${r.cause && r.cause !== first ? `<span>${esc(sentence(r.cause))}</span>` : ""}<small>${esc([sentence(r.state.toLowerCase()), r.who, r.day].filter(Boolean).join(" · "))}</small></div></li>`;
}

const RECORD_HEAD: Record<RecordKind, string> = { mission: "Missions", undertaking: "Goals and promises", operation: "Operations", bond: "Bonds", knowledge: "Who knows what", person: "People", contract: "Summoning contracts", bloodline: "Bloodline", bounty: "Bingo Book" };
const RECORD_PART: Partial<Record<RecordKind, Feature>> = { mission: "missions", bounty: "bingo" };
/** The header's quests that no ledger line has touched, and the ledger's own, newest first. Story quests and what the character has learned are under Events, while that is on. */
function listed(msg: StateMsg, kind: RecordKind): { fresh: string[]; rows: LedgerRecord[] } {
  const s = msg.view.state, part = RECORD_PART[kind], news = isOn(msg.settings, "news");
  if (part && !isOn(msg.settings, part)) return { fresh: [], rows: [] };
  const story = new Set(news ? msg.known.events.map((x) => x.code) : []), told = (r: LedgerRecord) => news && r.kind === "knowledge" && r.who === s.header!.name;
  return {
    fresh: kind === "mission" ? s.header!.quests.filter((q) => ![...story].some((c) => c && q.includes(c)) && !s.records.some((r) => r.kind === "mission" && q.includes(r.id))) : [],
    rows: [...s.records].reverse().filter((r) => r.kind === kind && !story.has(r.id) && !told(r)),
  };
}
export const openCount = (msg: StateMsg, kinds: RecordKind[]): number => kinds.reduce((n, kind) => { const { fresh, rows } = listed(msg, kind); return n + fresh.length + rows.filter((r) => r.open).length; }, 0);

/** The ledger's records of these kinds, a folding list for each and the closed ones at the end. */
export function renderRecords(msg: StateMsg, ui: Ui, kinds: RecordKind[]): string {
  const s = msg.view.state;
  const line = (r: LedgerRecord) => {
    if (r.id.startsWith("#8")) return mission(s, r.id, msg.settings.inject, r);
    if (r.kind === "undertaking") return goal(s, r);
    const title = r.kind === "mission" ? s.questTitles[r.id] || r.id : r.kind === "bond" ? `${r.id} → ${r.who}` : [r.id, r.who].filter(Boolean).join(", ");
    return `<li class="nlw-rec"><b>${esc(title)}</b>${r.day ? `<span class="nlw-dim">${esc(r.day)}</span>` : ""}<div>${esc(r.state)}</div>${r.cause ? `<div class="nlw-small nlw-dim">${esc(r.cause)}</div>` : ""}</li>`;
  };
  const header = (q: string) => { const id = q.match(/#8\d{6}/)?.[0]; return id ? mission(s, id, msg.settings.inject, undefined, q.slice(q.indexOf(id) + id.length).replace(/^[\s|]+/, "")) : quest(q); };
  const all = kinds.map((kind) => ({ kind, ...listed(msg, kind) }));
  const done = all.flatMap((x) => x.rows.filter((r) => !r.open));
  return all.map(({ kind, fresh, rows }) => { const open = rows.filter((r) => r.open), n = fresh.length + open.length; return n ? fold(ui, `rec:${kind}`, RECORD_HEAD[kind], `<ul>${fresh.map(header).join("")}${open.map(line).join("")}</ul>`, String(n)) : ""; }).join("")
    + (done.length ? `<details class="nlw-checks nlw-done"><summary>${done.length} closed</summary><ul>${done.map(line).join("")}</ul></details>` : "");
}
