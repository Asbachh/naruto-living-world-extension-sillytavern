import type { CatalogEntry } from "../../shared/catalog";
import { castText, sealsMissing } from "../../shared/clash";
import type { JutsuView } from "../../shared/engine";
import { CAP } from "../../shared/rules";
import { RANKS, STAGES } from "../../shared/types";
import { btn, esc } from "../html";
import { empty, form, row } from "../parts";
import { SORTS, type StateMsg, type Ui } from "../ui";

function jutsuForm(j: JutsuView | null, shelf: string): string {
  const opt = (list: readonly string[], v: string | null | undefined) => list.map((x) => `<option${x === v ? " selected" : ""}>${x}</option>`).join("");
  const val = (v: unknown) => esc(String(v ?? ""));
  const stage = j?.stage ?? (shelf === "stored" ? "Stored" : "Usable");
  return form("jutsu", j ? `Edit ${j.name}` : "Add a jutsu", `<div class="nlw-fields">
    ${j ? "" : `<label class="wide">Name<input name="name" list="nlw-found" data-search autocomplete="off" placeholder="Type to search the jutsu book" required></label><datalist id="nlw-found"></datalist>`}
    <label>Rank<select name="rank"><option value="">From the book</option>${opt(RANKS, j?.rank)}</select></label>
    <label>Stage<select name="stage">${opt(STAGES, stage)}</select></label>
    <label>Study done<input type="number" name="done" min="0" value="${j?.study?.done ?? 0}"></label>
    <label>Study needed<input type="number" name="need" min="1" value="${j?.study?.need ?? 3}"></label>
    <label>Base chakra<input type="number" name="base" min="1" value="${j?.baseFrom === "rank" ? "" : val(j?.base)}" placeholder="${val(j?.base) || "auto"}"></label>
    <label>Nature<input name="nature" value="${val(j?.nature)}" placeholder="Fire"></label>
    <label class="wide">Hand seals<input name="seals" value="${val(j?.seals)}"></label>
    <label class="wide">Learned or taken from<input name="from" value="${val(j?.from)}"></label></div>`,
    j ? btn("line", "Delete", { line: `-JUTSU ${j.name}` }, "nlw-btn--bad") : "", j ? { name: j.name } : {});
}

export const foundOptions = (results: CatalogEntry[]) => results.map((r) => `<option value="${esc(r.name)}">${esc([r.rank && `${r.rank}-rank`, r.nature].filter(Boolean).join(" · "))}</option>`).join("");

function jutsuCard(j: JutsuView, ui: Ui, msg: StateMsg, shelf: string): string {
  const h = msg.view.state.header;
  if (ui.editing === `jutsu:${j.key}`) return `<li class="nlw-scroll-j open"><div class="nlw-scroll-j__top nlw-card__h"><span class="nlw-rank r-${j.rank ?? "x"}">${j.rank ?? "?"}</span><span class="nlw-card__t"><b>${esc(j.name)}</b></span></div><div class="nlw-scroll-j__paper">${jutsuForm(j, shelf)}</div></li>`;
  const c = j.cost;
  const eff = c.efficiency ?? 0;
  const blocked = j.learned && c.blocks.length > 0;
  const cost = c.standing === null ? `<span class="nlw-dim">No cost known</span>`
    : `<div class="nlw-sum"><span>${j.baseFrom === "rank" ? "about " : ""}${j.base} base</span>${c.factors.map((f) => `<span>×${f.x} ${esc(f.label)}</span>`).join("")}${c.factors.filter((f) => f.x > 1).reduce((n, f) => n * f.x, 1) > CAP ? `<span>waste stops at ×${CAP}</span>` : ""}<b>= ${c.now ?? c.standing} chakra</b></div>
      <div class="nlw-flow" aria-hidden="true"><i style="width:${eff}%"></i></div>
      <div class="nlw-dim nlw-small">${eff >= 100 ? "No chakra is wasted." : `${eff}% reaches the jutsu; the rest is wasted.`}${c.now !== c.standing ? ` Usually costs ${c.standing}.` : ""}${c.perClone ? ` +${c.perClone} for each extra clone.` : ""}</div>`;
  const study = j.study ? `<div class="nlw-study"><span class="nlw-cells">${Array.from({ length: Math.min(12, j.study.need) }, (_, i) => `<i class="${i < j.study!.done ? "on" : ""}"></i>`).join("")}</span><span>${j.study.done}/${j.study.need} sessions</span></div>` : "";
  const state = !j.learned ? "" : c.blocks.length ? `<div class="nlw-state nlw-bad">Can't cast: ${esc(c.blocks.join("; "))}</div>` : c.risks.length ? `<div class="nlw-state nlw-warn">Risk: ${esc(c.risks.join("; "))}</div>` : "";
  const brief = !j.learned ? (j.study ? `${j.study.done}/${j.study.need} sessions` : j.stage === "Stored" ? "Not studied yet" : "") : c.standing === null ? "No cost known" : `${c.now ?? c.standing} chakra`;
  const verdict = !j.learned ? "" : blocked ? `<span class="nlw-bad">Can't cast</span>` : c.casts === null ? `<span class="nlw-good">Ready</span>` : `<span class="${c.risks.length ? "nlw-warn" : "nlw-good"}">${c.casts} cast${c.casts === 1 ? "" : "s"}</span>`;
  const id = `jutsu:${j.key}`;
  return `<li class="nlw-scroll-j" data-search-text="${esc(`${j.name} ${j.nature} ${j.kind} ${j.stage}`.toLowerCase())}"><details data-fold="${esc(id)}"${ui.open[id] ? " open" : ""}>
    <summary class="nlw-scroll-j__top nlw-card__h"><span class="nlw-rank r-${j.rank ?? "x"}">${j.rank ?? "?"}</span><span class="nlw-card__t"><b>${esc(j.name)}</b><small>${esc([brief, j.nature.replace(/ Release$/, "")].filter(Boolean).join(" · "))}</small></span>${j.stage === "Usable" || j.stage === "Stored" ? "" : `<span class="nlw-tag nlw-tag--${j.stage.toLowerCase()}">${j.stage}</span>`}${verdict}</summary>
    <div class="nlw-scroll-j__paper"><div>${j.learned || j.base !== null ? cost : ""}${study}${state}
    ${j.learned && sealsMissing(j, h) ? `<div class="nlw-state nlw-warn">Hand Seal Mode is on, but no seals are recorded for this one. Add them with Edit, or "none" if it needs none.</div>` : ""}
    ${row("Nature", j.nature)}${row("Seals", j.seals)}${row("From", j.from)}
    <div class="nlw-acts">${j.learned ? (blocked ? "" : btn("say", "Use", { text: castText(j, h) }, "nlw-btn--main")) : `${btn("line", "Study +1", { line: `STUDY ${j.name} +1` })}${j.study && j.study.done >= j.study.need ? btn("line", "Test cast done", { line: `JUTSU ${j.name} | Unstable` }, "nlw-btn--main") : ""}`}<span class="nlw-gap"></span>${btn("edit", "Edit", { target: id })}</div></div></div></details></li>`;
}

/** Jutsu: what the character has learned, and what is stored or being studied. */
export function renderJutsu(msg: StateMsg, ui: Ui, shelf: string): string {
  const all = msg.view.jutsu;
  const mine = all.filter((j) => j.learned === (shelf === "learned"));
  const by: Record<Ui["sort"], (a: JutsuView, b: JutsuView) => number> = {
    Rank: () => 0, // the backend's order
    Name: (a, b) => a.name.localeCompare(b.name),
    Cost: (a, b) => (a.cost.now ?? a.cost.standing ?? Infinity) - (b.cost.now ?? b.cost.standing ?? Infinity) || 0,
    "Casts left": (a, b) => (b.cost.blocks.length ? -1 : b.cost.casts ?? 0) - (a.cost.blocks.length ? -1 : a.cost.casts ?? 0),
  };
  // Finding tools only earn their space once there is something to search through.
  const many = mine.length > 5;
  const list = mine.filter((j) => !many || !ui.ready || shelf === "stored" || !j.cost.blocks.length || ui.editing === `jutsu:${j.key}`).sort(by[many ? ui.sort : "Rank"]);
  const add = btn("edit", "Add", { target: "jutsu:new" }, "nlw-btn--main");
  const tools = !many ? `<div class="nlw-tools"><span class="nlw-gap"></span>${add}</div>` : `<div class="nlw-tools"><input type="search" data-filter aria-label="Find a jutsu" placeholder="Find a jutsu" value="${esc(ui.filter)}">${add}</div>${shelf === "learned" ? `<div class="nlw-sort"><label>Sort by <select data-sort>${SORTS.map((s) => `<option${s === ui.sort ? " selected" : ""}>${s}</option>`).join("")}</select></label><label><input type="checkbox" data-ready${ui.ready ? " checked" : ""}> Castable now</label></div>` : ""}`;
  return `${ui.editing === "jutsu:new" ? jutsuForm(null, shelf) : tools}<p class="nlw-empty" data-none hidden>No jutsu matches.</p>
    ${list.length ? `<ul class="nlw-cards">${list.map((j) => jutsuCard(j, ui, msg, shelf)).join("")}</ul>` : mine.length ? empty("Nothing can be cast right now.") : empty(shelf === "learned" ? "No learned jutsu yet. Techniques on the header's Signature appear here." : "Nothing stored. Scrolls, techniques seen in play and jutsu being studied go here.")}`;
}
