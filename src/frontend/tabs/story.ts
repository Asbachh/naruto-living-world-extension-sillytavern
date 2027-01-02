import { shortName } from "../../shared/cast";
import { isOn, type Feature } from "../../shared/features";
import { splitLedger } from "../../shared/records";
import { comingUp, happened, leaders, yourMark } from "../events";
import { btn, esc } from "../html";
import { empty, fold, head, paper, row } from "../parts";
import { renderRecords } from "../records";
import type { StateMsg, Ui } from "../ui";

/** Story: what is going on now, what the character has taken on, the news, and the ledger behind it all. */
export function renderStory(msg: StateMsg, ui: Ui, at: string): string {
  const on = (f: Feature) => isOn(msg.settings, f);
  if (at === "missions") return renderRecords(msg, ui, ["mission", "undertaking", "operation"]) || empty("No missions or promises right now.");
  if (at === "news") return happened(msg, ui);
  if (at === "world") return `${on("road") ? yourMark(msg) : ""}${on("news") ? leaders(msg) : ""}` || empty("Nothing has changed from the original story yet.");
  return at === "ledger" ? ledger(msg, ui) : now(msg, ui);
}

function now(msg: StateMsg, ui: Ui): string {
  const h = msg.view.state.header!, here = h.transit ? "On the road" : h.place.at(-1) ?? "", on = (f: Feature) => isOn(msg.settings, f);
  return `<div class="nlw-map"><div><b>${esc(here)}</b><small>${esc(h.transit || h.place.slice(0, -1).join(" → "))}</small></div>${here && on("map") ? btn("tab", "Show on map", { tab: "map" }) : ""}</div>
    <div class="nlw-scene"><small>${esc(h.dateText.split("|").map((x) => x.trim()).join(" · "))}</small>${h.scene ? `<p>${esc(h.scene)}</p>` : ""}${row("Goal", h.objective)}${row("Hooks", h.hooks)}</div>${comingUp(msg, ui)}`;
}

function ledger(msg: StateMsg, ui: Ui): string {
  const s = msg.view.state, h = s.header!, log = [...s.log].reverse().slice(0, 100), n = msg.known.hidden;
  const kept = n ? `<p class="nlw-dim nlw-small nlw-hint">${n === 1 ? "1 entry isn't" : `${n} entries aren't`} shown: ${esc(shortName(h.name) || "your character")} has no way of knowing ${n === 1 ? "it" : "them"} yet.</p>` : "";
  const entry = (l: (typeof log)[number]) => `<div class="nlw-row" data-search-text="${esc(`${l.day} ${l.text}`.toLowerCase())}"><span class="nlw-k">${esc(l.day)}</span><ul class="nlw-v nlw-log">${splitLedger(l.text).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  const search = log.length > 5 ? `<div class="nlw-tools"><input type="search" data-filter aria-label="Search the ledger" placeholder="Search the ledger" value="${esc(ui.filter)}"></div><p class="nlw-empty" data-none hidden>No entry matches.</p>` : "";
  return `${head("Ledger")}${log.length ? `${search}${paper(log.map(entry).join(""), "nlw-logbook")}` : empty("Nothing on the ledger yet.")}${kept}
    ${renderRecords(msg, ui, ["bond", "knowledge", "person", "contract", "bounty"])}${fold(ui, "campaign", "Campaign", row("Phase", h.phase) + row("Chapter", h.chapter) + row("Arc", h.token) + row("Modes", h.modes), "", false)}`;
}
