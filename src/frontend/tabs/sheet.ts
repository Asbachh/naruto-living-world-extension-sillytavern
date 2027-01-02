import { capacityOf } from "../../shared/conditions";
import { STATS, STYLE_RANKS, type Header } from "../../shared/types";
import { nationStyle, seal } from "../crest";
import { face, phaseOf } from "../faces";
import { btn, esc } from "../html";
import { empty, form, head, paper } from "../parts";
import { renderRecords } from "../records";
import type { StateMsg, Ui } from "../ui";

/** Sheet: who the character is and what they can do, and what they carry. */
export const renderSheet = (msg: StateMsg, ui: Ui, at: string): string => (at === "gear" ? gear(msg.view.state.header!) : skills(msg, ui));

const NATURE: Record<string, string> = { Fire: "火", Wind: "風", Lightning: "雷", Earth: "土", Water: "水" };
/** The player's own registration card, in their village's colours. */
function card(msg: StateMsg): string {
  const h = msg.view.state.header!, band = msg.view.band, village = band?.village;
  const about = h.identity.split(/ — /)[0]!.split("|").slice(1).map((x) => x.trim()).filter(Boolean), age = about.find((x) => /^Age\b/i.test(x)) ?? "";
  const line = (k: string, x: string) => (x ? `<div><dt>${k}</dt><dd>${esc(x)}</dd></div>` : "");
  return `<article class="nlw-regcard"${nationStyle(band)}><header>${village ? seal(village) : ""}<b>Shinobi Registration</b><span aria-hidden="true">忍者登録証</span></header><div>${face({ name: h.name, band, worn: msg.view.cast.worn, persona: msg.persona.picture }, phaseOf(h), "wide")}<div><h3>${esc(h.name)}</h3>
    <dl>${line("Age", age.replace(/^Age\s*:?\s*/i, ""))}${line("About", about.filter((x) => x !== age).join(", "))}${line("Loyal to", h.allegiance)}${line("Reserve", [h.tier, h.control && `${h.control} control`].filter(Boolean).join(", "))}</dl>
    ${h.natures.length ? `<ul>${h.natures.map((n) => `<li class="n-${esc(n.toLowerCase())}"><i aria-hidden="true">${NATURE[n] ?? "気"}</i>${esc(n)}</li>`).join("")}</ul>` : ""}</div></div></article>`;
}

const STAT_NAME: Record<string, string> = { Nin: "Ninjutsu", Tai: "Taijutsu", Gen: "Genjutsu", Int: "Intelligence", Str: "Strength", Spd: "Speed", Sta: "Stamina", Seals: "Hand seals" };

/** Databook-style stat wheel. The dashed line is the Sheet; the filled shape is after conditions. */
function wheel(h: Header, effective: StateMsg["view"]["effective"]): string {
  const [cx, cy, R] = [170, 128, 86];
  const at = (i: number, r: number) => {
    const a = (i / STATS.length) * Math.PI * 2 - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  };
  const shape = (v: (s: (typeof STATS)[number]) => number) => STATS.map((s, i) => at(i, (v(s) / 5) * R).map((n) => n.toFixed(1)).join(",")).join(" ");
  const base = (s: (typeof STATS)[number]) => h.stats[s] ?? 0;
  const now = (s: (typeof STATS)[number]) => effective[s] ?? base(s);
  const labels = STATS.map((s, i) => {
    const [x, y] = at(i, R + (i % 4 ? 15 : 24));
    const side = i % 4 === 0 ? "middle" : i < 4 ? "start" : "end"; // keeps names off the rim
    const lost = now(s) < base(s);
    return `<g><title>${STAT_NAME[s]}: ${base(s)}${lost ? `, ${now(s)} with conditions` : ""}. Roll d20 +${now(s) * 2}</title><text text-anchor="${side}" x="${x.toFixed(1)}" y="${(y - 1).toFixed(1)}">${STAT_NAME[s]}</text><text class="val${lost ? " down" : ""}" text-anchor="${side}" x="${x.toFixed(1)}" y="${(y + 14).toFixed(1)}">${now(s)}${lost ? ` of ${base(s)}` : ""}<tspan class="roll"> +${now(s) * 2}</tspan></text></g>`;
  }).join("");
  return `<svg class="nlw-wheel" viewBox="0 0 340 264" role="img" aria-label="${esc(STATS.map((s) => `${STAT_NAME[s]} ${now(s)}`).join(", "))}">
    <circle class="rim" cx="${cx}" cy="${cy}" r="${R}"/>${[1, 2, 3, 4].map((n) => `<circle class="ring" cx="${cx}" cy="${cy}" r="${(R * n) / 5}"/>`).join("")}
    ${STATS.map((_, i) => { const [x, y] = at(i, R); return `<line class="spoke" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join("")}
    <polygon class="base" points="${shape(base)}"/><polygon class="now" points="${shape(now)}"/>${labels}</svg>`;
}

function dice(msg: StateMsg): string {
  const { dice: on, rolls } = msg.view.state;
  const say = (text: string, label: string) => btn("say", label, { text });
  if (!on) return `${head("Dice / Stat Block Mode", say("Switch to Dice Mode", "Turn on"))}<p class="nlw-lead nlw-dim">Shows your stats and lets d20 checks decide uncertain actions.</p>`;
  const list = [...rolls].reverse().slice(0, 8).map((r) => `<li class="nlw-roll"><span>${esc(r.sum)}${r.against ? ` <b>vs ${esc(r.against)}</b>` : ""}</span>${r.result ? `<span class="nlw-tag ${/success/i.test(r.result) ? "nlw-tag--healed" : /fail|complication/i.test(r.result) ? "nlw-tag--raw" : ""}">${esc(r.result)}</span>` : ""}</li>`).join("");
  return `${head("Dice / Stat Block Mode", say("Drop Dice Mode", "Turn off"))}<p class="nlw-lead nlw-dim">Roll d20 + twice the stat against 10 routine, 15 hard, 20 expert or 25 heroic.</p>${list ? `<ul>${list}</ul>` : empty("No rolls yet.")}`;
}

function skills(msg: StateMsg, ui: Ui): string {
  const { state, effective } = msg.view;
  const h = state.header!;
  const total = STATS.reduce((n, s) => n + (h.stats[s] ?? 0), 0);
  const statForm = form("stats", "Correct stats", `<div class="nlw-fields">${STATS.map((s) => `<label>${STAT_NAME[s]}<input type="number" name="${s}" min="0.5" max="5" step="0.5" value="${h.stats[s] ?? 0.5}"></label>`).join("")}</div>`);
  const styles = h.styles.map((s) => {
    const next = STYLE_RANKS[STYLE_RANKS.indexOf(s.rank) + 1];
    const at = s.progress ?? 0;
    return `<div class="nlw-style"><div><b>${esc(s.name)}</b><span class="nlw-tag">${s.rank}</span></div>${next && s.progress !== null ? `<div><span class="nlw-cells" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `<i class="${i < at ? "on" : ""}"></i>`).join("")}</span><small>${at >= 5 ? `Full: a ${next === "Kami" ? "world-famous feat" : "test"} can make it ${next}` : `${at} of 5 to ${next}`}</small></div>` : ""}</div>`;
  }).join("");
  const stats = !state.dice ? "" : ui.editing === "stats" ? statForm : head(`Stats ${total}/40`, btn("edit", "Edit", { target: "stats" })) + (Object.keys(h.stats).length ? wheel(h, effective) : empty("The header has no Sheet line yet."));
  return `${card(msg)}${ui.editing === "stats" ? stats : ""}${head("Styles")}${styles ? paper(styles, "nlw-styles") : empty("No styles listed.")}
    ${renderRecords(msg, ui, ["bloodline"])}${ui.editing === "stats" ? "" : stats}${dice(msg)}`;
}

/** Gear without the counted tools and ryo, which have their own rows. */
const kit = (gear: string) => gear.split(/,(?!\d)\s*/).filter((g) => !/×\s*\d+|^Ry[oō]\b/i.test(g)).join(", ");

function gear(h: Header): string {
  const tool = ({ name, count }: Header["tools"][number]) => {
    const cap = capacityOf(name);
    return `<li class="${count === 0 ? "out" : cap && count <= 2 ? "few" : ""}"><b>${count}${cap ? `<small>/${cap}</small>` : ""}</b><span>${esc(name.replace(/^./, (c) => c.toUpperCase()))}</span>${cap ? `<div class="nlw-track"><i style="width:${Math.min(100, (count / cap) * 100).toFixed(0)}%"></i></div>` : ""}</li>`;
  };
  const rest = kit(h.gear);
  return `${head("Pouch and holster")}${h.tools.length ? `<ul class="nlw-pouch">${h.tools.map(tool).join("")}</ul>` : empty("No counted tools.")}
    ${rest ? head("Kit") + paper(esc(rest.replace(/^./, (c) => c.toUpperCase()))) : ""}${h.ryo === null ? "" : `${head("Money")}<div class="nlw-ryo"><i aria-hidden="true">両</i><b>${h.ryo.toLocaleString("en-US")}</b> ryō</div>`}`;
}
