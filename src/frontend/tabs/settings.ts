import { FEATURES, isOn } from "../../shared/features";
import type { SaveMeta, Settings } from "../../shared/types";
import { btn, esc } from "../html";
import { check, empty, form, head, paper } from "../parts";
import { shelfNote } from "../shelf";
import { SIZES, type StateMsg, type Ui } from "../ui";

/** Settings: saves, a switch for every part of the window, and everything else there is to choose. */
export const renderSettings = (msg: StateMsg, ui: Ui, at: string): string => (at === "features" ? features(msg.settings, msg.pages) : at === "options" ? options(msg, ui) : saves(msg, ui));

function saveCard(s: SaveMeta, chatId: string, ui: Ui, newest: boolean): string {
  const when = new Date(s.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const id = `save:${s.id}`;
  const sure = ui.confirming === s.id;
  return `<li class="nlw-scroll-j"><details data-fold="${esc(id)}"${ui.open[id] ?? newest ? " open" : ""}><summary class="nlw-scroll-j__top nlw-card__h"><span class="nlw-rank" aria-hidden="true">録</span><span class="nlw-card__t"><b>${esc(s.label || s.place || "World State")}</b><small>${esc([s.day === null ? "" : `Day ${s.day}`, when].filter(Boolean).join(" · "))}</small></span>${s.auto ? `<span class="nlw-tag">Auto</span>` : ""}${s.chatId === chatId ? "" : `<span class="nlw-tag">Other chat</span>`}</summary>
    <div class="nlw-scroll-j__paper"><div><div>${esc([s.name, s.place].filter(Boolean).join(" · "))}</div>
    <div class="nlw-acts">${btn("save.resume", "Resume", { id: s.id })}${btn("save.copy", "Copy", { id: s.id })}<span class="nlw-gap"></span>${btn("save.delete", sure ? "Delete for good?" : "Delete", { id: s.id }, "nlw-btn--bad")}</div></div></div></details></li>`;
}

/** How Smart pages is doing. Empty when it's off, and until it has done something. */
function pagesNote(p: StateMsg["pages"]): string {
  if (!p) return "";
  const { ready, last } = p, tokens = last ? Math.round(last.spared / 400) * 100 : 0;
  const text = ready === "update" ? "Smart pages isn't working yet: it needs a newer Lumiverse." : ready === "permission" ? "Smart pages isn't working yet: it needs the generation permission. In Lumiverse, open this extension's details under Extensions and allow it there."
    : !last ? "Ready. It starts with the next reply." : last.back || tokens ? `Last reply: ${[tokens && `about ${tokens.toLocaleString("en-US")} tokens left out`, last.back && `${last.back} page${last.back === 1 ? "" : "s"} brought back after a broken header`].filter(Boolean).join(", ")}.` : "Last reply: every page was needed as it is.";
  return `<p class="${ready === "yes" ? "nlw-small nlw-hint nlw-dim" : "nlw-note"}" data-pages>${text}</p>`;
}

function features(s: Settings, pages: StateMsg["pages"]): string {
  const off = FEATURES.filter((f) => !s[f.id]).length, places = [...new Set(FEATURES.map((f) => f.at))], note = pagesNote(pages), stuck = !!pages && pages.ready !== "yes";
  return `${stuck ? note : ""}<p class="nlw-dim nlw-small nlw-lead">Turn off any part you don't want. Nothing is deleted, so it's all still there when you turn it on again.</p>
    ${off ? `<div class="nlw-tools nlw-tools--note"><b>${off} off</b><span class="nlw-gap"></span>${btn("features.on", "Turn everything on")}</div>` : ""}${places.map((at) => head(at) + paper(FEATURES.filter((f) => f.at === at).map((f) => check(s, f.id, f.name, !!f.needs && !isOn(s, f.needs), f.about)).join(""), "nlw-sets")).join("")}${stuck ? "" : note}`;
}

function options(msg: StateMsg, ui: Ui): string {
  const s = msg.settings, edits = [...msg.edits].reverse().slice(0, 10);
  const size = `<div class="nlw-set"><span>Size</span><span class="nlw-segs">${SIZES.map((x) => `<button type="button" class="nlw-seg" data-act="size" data-size="${x}" aria-pressed="${ui.size === x}">${x[0]!.toUpperCase()}${x.slice(1)}</button>`).join("")}</span></div>`;
  return `${head("Window")}${paper(size, "nlw-sets")}<p class="nlw-dim nlw-small nlw-hint" data-portraits>${esc(shelfNote())}</p>${msg.persona.allowed ? "" : `<p class="nlw-dim nlw-small nlw-hint" data-persona>To see your persona's picture on the Sheet, allow the personas and images permissions in this extension's details in Lumiverse.</p>`}
    ${head("Notes to the AI")}${paper(check(s, "inject", "Remind the AI of costs and open ledger state") + check(s, "world", "Tell the AI what goes on out of sight", !s.inject), "nlw-sets")}
    ${head("Saving")}${paper(check(s, "autosave", "Save each new in-world day"), "nlw-sets")}
    ${head("Your edits")}${edits.length ? paper(edits.map((e) => `<div class="nlw-row nlw-row--act"><span class="nlw-v">${esc(e.lines.join("; "))}${msg.unused.includes(e.id) ? `<div class="nlw-small nlw-dim">Not in use: made on another version of the reply</div>` : ""}</span>${btn("undo", "Undo", { id: e.id })}</div>`).join("")) : empty("You haven't corrected anything.")}`;
}

function saves(msg: StateMsg, ui: Ui): string {
  const first = `<p class="nlw-note">Coming from Naruto Living World? Copy a save there and import it here. Keep only one of the two turned on, or both will add their notes to the same reply.</p>`;
  return `${msg.saves.length ? "" : first}<form class="nlw-tools" data-form="save"><input name="label" aria-label="Save name" placeholder="Name this save" maxlength="80" autocomplete="off"><button type="submit" class="nlw-btn nlw-btn--main">Save</button></form>
    ${msg.saves.length ? `<ul class="nlw-cards">${msg.saves.map((s, i) => saveCard(s, msg.chatId, ui, i === 0)).join("")}</ul>` : empty("No saves yet.")}
    <p class="nlw-dim nlw-small nlw-hint">To continue from a save, open a new chat with the Naruto card, press Resume, then send the message.</p>
    ${ui.editing === "import" ? form("import", "Import a save", `<textarea name="text" rows="5" aria-label="Save text" placeholder="===NARUTO_CAMPAIGN_SAVE==="></textarea>`) : btn("edit", "Import a save", { target: "import" })}`;
}
