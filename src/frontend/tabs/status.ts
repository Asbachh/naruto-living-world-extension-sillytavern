import { homeOf, samePerson } from "../../shared/cast";
import type { Condition } from "../../shared/conditions";
import { isOn, type Feature } from "../../shared/features";
import { formsNow } from "../../shared/forms";
import type { Combatant, CombatPanel, Header } from "../../shared/types";
import { sealOf, WELL } from "../ailments";
import { bodyPanel } from "../body";
import { sceneFor } from "../book";
import { sitter } from "../cast";
import { face } from "../faces";
import { bars } from "../fight";
import { renderGuide } from "../guide";
import { btn, esc } from "../html";
import { check, form, head, row } from "../parts";
import type { StateMsg, Ui } from "../ui";

/** Status: the body and what ails it, and the fight while one is on. */
export const renderStatus = (msg: StateMsg, ui: Ui, at: string): string => `${ui.editing === "vitals" ? vitalsForm(msg.view.state.header!) : ""}${at === "fight" ? fight(msg, ui) : body(msg, ui)}`;

const condition = (c: Condition, since: string) => `<li class="nlw-cond k-${c.kind}${c.grave ? " grave" : ""}"><span class="nlw-seal" aria-hidden="true">${sealOf(c)}</span>
    <div><b>${esc(c.name)}</b>${since}${c.effect ? `<div class="nlw-small">${esc(c.effect)}</div>` : ""}${c.detail ? `<div class="nlw-small nlw-dim">${esc(c.detail)}</div>` : ""}</div></li>`;

function portrait(f: Combatant, msg: StateMsg): string {
  const { header, combat } = msg.view.state, me = samePerson(f.name, header!.name), s = sceneFor(msg), known = s.people.find((p) => samePerson(p.name, f.name));
  return me ? face({ name: header!.name, band: s.mine, worn: s.worn }, s.phase) : face(known ? sitter(known, s) : { name: f.name, band: { village: homeOf(f.name), struck: false }, worn: f.notes, unnamed: combat!.fighters.length > 0 && !/\p{Lu}/u.test(f.name) }, s.phase);
}
function fighter(f: Combatant, msg: StateMsg): string {
  return `<li class="nlw-fighter">${portrait(f, msg)}<div><b>${esc(f.name)}</b>${bars(f)}
    ${f.tags.length ? `<div class="nlw-chips">${f.tags.map((x) => `<span class="out">${esc(x)}</span>`).join("")}</div>` : ""}${f.notes.length ? `<div class="nlw-small">${esc(f.notes.join("; "))}</div>` : ""}</div></li>`;
}

const combat = (c: CombatPanel, helper: string, msg: StateMsg) => `<section class="nlw-fight"><h3><span aria-hidden="true">戦</span>Combat${c.exchange ? `<em>Exchange ${c.exchange}</em>` : ""}</h3>
  <ul>${c.fighters.map((f) => fighter(f, msg)).join("")}</ul>
  ${row("Field", c.field)}${row("Exits", c.exits)}${row("Stakes", c.stakes)}${helper}</section>`;

/** A beast's pool runs to five figures; the player's own numbers read as the header prints them. */
const num = (n: number) => (n < 10_000 ? String(n) : n.toLocaleString("en-US"));
const gain = (to: number | null, p: Header["hp"]) => (to === null || !p ? "–" : `${num(to)}${to > p.now ? ` <em>+${num(to - p.now)}</em>` : ""}`);

function recovery(msg: StateMsg): string {
  const { options, rawWound, beast } = msg.view.recovery;
  const h = msg.view.state.header!;
  const drained = !!beast && beast.now < beast.max;
  const hurt = (h.hp && h.hp.now < h.hp.max) || (h.chakra && h.chakra.now < h.chakra.max) || drained;
  if (!options.length || !hurt) return "";
  return `${head("Recovery")}${rawWound ? `<p class="nlw-warn nlw-lead">A Raw wound stops HP coming back. Get it treated first.</p>` : ""}
    <table class="nlw-rest"><thead><tr><th></th><th>HP</th><th>Chakra</th>${drained ? `<th>${esc(beast.name)}</th>` : ""}<th></th></tr></thead><tbody>${options.map((o) => `<tr><th>${o.label}</th><td>${gain(o.hp, h.hp)}</td><td>${gain(o.chakra, h.chakra)}</td>${drained ? `<td>${gain(o.beast, beast)}</td>` : ""}<td>${btn("say", "Do it", { text: o.say })}</td></tr>`).join("")}</tbody></table>`;
}

function vitalsForm(h: Header): string {
  const n = (name: string, label: string, v: number | undefined) => `<input type="number" name="${name}" min="0" value="${v ?? 0}" aria-label="${label}">`;
  const line = (label: string, a: string, b: string) => `<div class="nlw-vital"><b>${label}</b>${a}<span>of</span>${b}</div>`;
  return form("vitals", "Edit HP and chakra", `${line("HP", n("hp", "HP", h.hp?.now), n("hpmax", "HP max", h.hp?.max))}${h.chakra ? line("Chakra", n("ck", "Chakra", h.chakra.now), n("ckmax", "Chakra max", h.chakra.max)) : ""}`);
}

function fight(msg: StateMsg, ui: Ui): string {
  const guide = isOn(msg.settings, "guide") ? renderGuide(msg.view, ui.clash, ui.open, check(msg.settings, "sheets", "Show everything about them (spoilers)")) : "";
  return combat(msg.view.state.combat!, guide, msg);
}

function body(msg: StateMsg, ui: Ui): string {
  const { state, conditions } = msg.view, on = (f: Feature) => isOn(msg.settings, f);
  const fresh = state.headerTurn === state.turn;
  const since = (text: string) => {
    const s = state.since[text.toLowerCase()];
    return !s || s.day === null ? "" : fresh && s.turn === state.turn ? ` <span class="nlw-new">New</span>` : ` <span class="nlw-since">since Day ${s.day}</span>`;
  };
  const ailing = conditions.filter((c) => !WELL.test(c.name));
  const changes = fresh && on("changes") ? state.changes : [];
  const h = state.header!;
  const list = ailing.length ? `<ul class="nlw-conds">${ailing.map((c) => condition(c, since(c.name))).join("")}</ul>`
    : `<p class="nlw-good">${conditions[0] ? esc(conditions[0].name) : "Nothing wrong"}</p>`;
  const forms = formsNow(h);
  return `${changes.length ? `<div class="nlw-changes" role="status"><b>This reply</b><ul>${changes.map((c) => `<li class="${c.good ? "good" : "bad"}">${esc(c.text)}</li>`).join("")}</ul></div>` : ""}
    ${head("Body")}${bodyPanel(h, `<h4 class="nlw-body__t">Conditions</h4>${list}`, ui.part, since)}${forms.length ? `<p class="nlw-forms"><b>Active:</b> ${esc(forms.join(" · "))}</p>` : ""}
    ${on("recovery") ? recovery(msg) : ""}${on("cast") ? "" : `${h.party ? head("Right now") : ""}${row("With", h.party)}`}`;
}
