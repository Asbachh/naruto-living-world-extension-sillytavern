import { isOn } from "../shared/features";
import { sealOf, WELL } from "./ailments";
import { pageOf, renderBook } from "./book";
import { renderCast } from "./cast";
import { crest, nationStyle } from "./crest";
import { btn, esc } from "./html";
import { renderMap, type MapInfo } from "./map";
import { check, empty } from "./parts";
import { sectionOf } from "./sections";
import { renderJutsu } from "./tabs/jutsu";
import { renderSettings } from "./tabs/settings";
import { renderSheet } from "./tabs/sheet";
import { renderStatus } from "./tabs/status";
import { renderStory } from "./tabs/story";
import type { StateMsg, Ui } from "./ui";

/** The frame: the bar at the top, the page of the open tab, and the foot. */
const NAME = "Shinobi Chronicle";

function spiral(): string {
  let d = "M50 50";
  for (let i = 1; i <= 60; i++) {
    const a = i * 0.27;
    const r = i * 0.62;
    d += `L${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  }
  return d;
}
const SPIRAL = spiral();

function gauge(label: string, now: number, max: number, cls: string, was: number | null = null): string {
  const pct = max > 0 ? Math.max(0, Math.min(100, (now / max) * 100)) : 0;
  const d = was === null ? 0 : now - was;
  const state = cls === "pool" ? "" : pct < 25 ? " low" : pct < 50 ? " half" : "";
  return `<div class="nlw-g nlw-g--${cls}${state}"><span class="nlw-g__k">${esc(label)}</span><span class="nlw-g__t" role="meter" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${now}"><span><i style="width:${pct.toFixed(1)}%"></i></span></span>
    <span class="nlw-g__n"><b>${now}</b>/${max}</span><span class="nlw-g__d ${d > 0 ? "up" : "down"}"${d ? ` title="Changed in this reply"` : ""}>${d ? `${d > 0 ? "+" : "−"}${Math.abs(d)}` : ""}</span></div>`;
}

/** Every ailment as a small seal, in view on any tab. */
function moodles(msg: StateMsg | null): string {
  if (!msg?.view.state.header || !isOn(msg.settings, "seals")) return "";
  const raw = msg.view.state.header.wounds.filter((w) => w.tag === "Raw");
  const seals = [
    ...(raw.length ? [`<i class="k-hp grave" title="${esc(`Raw wound: ${raw.map((w) => w.text).join("; ")}`)}"><b>傷</b>Raw wound</i>`] : []),
    ...msg.view.conditions.filter((c) => !WELL.test(c.name)).map((c) => `<i class="k-${c.kind}${c.grave ? " grave" : ""}" title="${esc([c.name, c.effect].filter(Boolean).join(": "))}"><b>${sealOf(c)}</b>${esc(c.name.replace(/^./, (x) => x.toUpperCase()))}</i>`),
  ];
  const names = [...(raw.length ? ["raw wound"] : []), ...msg.view.conditions.filter((c) => !WELL.test(c.name)).map((c) => c.name)];
  return seals.length ? `<button type="button" class="nlw-moods" data-act="tab" data-tab="status" data-sec="body" aria-label="${esc(`Conditions: ${names.join(", ")}`)}">${seals.join("")}</button>` : "";
}

/** The fight HUD: always on screen, whatever the tab. */
export function renderHud(msg: StateMsg | null): string {
  const h = msg?.view.state.header;
  const was = msg?.view.state.previous;
  const time = h?.dateText.match(/\d{1,2}:\d{2}/)?.[0];
  const bars = h ? [
    h.hp ? gauge("HP", h.hp.now, h.hp.max, "hp", was?.hp ?? null) : "",
    h.chakra ? gauge("Chakra", h.chakra.now, h.chakra.max, "ck", was?.chakra ?? null) : "",
    ...h.pools.map((p) => gauge(p.name, p.now, p.max, "pool")),
  ].join("") : "";
  const when = h && h.day !== null ? `Day ${h.day}${time ? `, ${time}` : ""}` : "";
  const where = !h ? "" : h.transit ? "On the road" : h.place.at(-1) ?? "";
  return `<div class="nlw-hud"${nationStyle(msg?.view.band)}>${crest(msg?.view.band, SPIRAL)}<div class="nlw-hud__top"><div class="nlw-hud__who"><b>${esc(h?.name || NAME)}</b>${when || where ? `<small>${when ? `<span>${when}</span>` : ""}${esc(where)}</small>` : ""}</div>
    ${h ? `<button type="button" class="nlw-icon" data-act="edit" data-target="vitals" aria-label="Edit HP and chakra" title="Edit HP and chakra">✎</button>` : ""}
    <button type="button" class="nlw-icon" data-act="collapse" aria-label="Minimize" title="Minimize">–</button></div>${bars ? `<div class="nlw-bars">${bars}</div>` : ""}${moodles(msg)}</div>`;
}

export function renderPill(msg: StateMsg | null): string {
  const h = msg?.view.state.header;
  const text = h ? [h.day === null ? "" : `Day ${h.day}`, h.hp ? `HP ${h.hp.now}` : "", h.chakra ? `Chakra ${h.chakra.now}` : ""].filter(Boolean).join(" · ") : NAME;
  const low = !!h?.hp?.max && h.hp.now / h.hp.max < 0.25;
  return `<button type="button" class="nlw-pill${low ? " low" : ""}"${nationStyle(msg?.view.band)} data-act="expand" aria-label="Open ${NAME}">${crest(msg?.view.band, SPIRAL)}<span>${esc(text)}</span></button>`;
}

/* ---------- page ---------- */

/** What the map goes by. Null until there is a header. */
export const mapOf = (msg: StateMsg | null): MapInfo | null => (msg?.view.state.header ? { header: msg.view.state.header, journey: msg.view.state.journey, atlas: msg.atlas, rooms: isOn(msg.settings, "rooms") } : null);

/** People: who is here, the databook with a page for each, and the Bingo Book. A page lies over the section it was opened from. */
function people(msg: StateMsg, ui: Ui, at: string): string {
  const s = msg.settings, page = ui.person && pageOf(msg, ui.person);
  if (at === "now" && !page) return renderCast(msg, ui.who) || empty("Nobody is with you right now.");
  const boxes = at === "wanted" && !page ? check(s, "sheets", "Show the whole book and its secrets (spoilers)")
    : `${check(s, "sheets", "Show what they keep to themselves (spoilers)")}${isOn(s, "fate") ? check(s, "spoilers", "Break every seal on what's in store for them (spoilers)") : ""}`;
  return renderBook(msg, ui, at, `<div class="nlw-bk__c">${boxes}</div>`);
}

export function render(msg: StateMsg, ui: Ui): string {
  const past = msg.turn < msg.totalTurns;
  const has = !!msg.view.state.header;
  const at = sectionOf(ui, msg), inner = ui.tab === "settings" ? renderSettings(msg, ui, at)
    : !has ? empty("No World State in this chat yet. It appears after the Naruto card's first gameplay reply.")
    : ui.tab === "status" ? renderStatus(msg, ui, at) : ui.tab === "sheet" ? renderSheet(msg, ui, at) : ui.tab === "jutsu" ? renderJutsu(msg, ui, at)
    : ui.tab === "people" ? people(msg, ui, at) : ui.tab === "map" ? renderMap(mapOf(msg)!, ui.map) : renderStory(msg, ui, at);
  return `${ui.notice ? `<p class="nlw-note nlw-note--now" role="status">${esc(ui.notice)}${ui.undo ? ` ${btn("undo", "Undo", { id: ui.undo })}` : ""}</p>` : ""}${past ? `<p class="nlw-note">You're looking at an earlier reply. Edits apply to the latest one.</p>` : ""}<div role="tabpanel">${inner}</div>`;
}

export function renderFoot(msg: StateMsg | null, checksOpen = false): string {
  if (!msg?.totalTurns) return "";
  const past = msg.turn < msg.totalTurns;
  const checks = msg.view.checks;
  if (msg.totalTurns < 2 && !checks.length) return "";
  const step = (act: string, label: string, mark: string, off: boolean) => `<button type="button" class="nlw-btn nlw-btn--sq" data-act="${act}" aria-label="${label}"${off ? " disabled" : ""}>${mark}</button>`;
  const steps = msg.totalTurns < 2 ? "" : `${step("prev", "Earlier reply", "‹", msg.turn <= 1)}<span>Reply ${msg.turn} of ${msg.totalTurns}</span>${step("next", "Later reply", "›", !past)}${past ? btn("latest", "Latest") : ""}`;
  const toggle = checks.length ? `<button type="button" class="nlw-btn nlw-btn--check" data-act="checks" aria-expanded="${checksOpen}">${checks.length} to check</button>` : "";
  return `${checks.length && checksOpen ? `<div class="nlw-checklist"><b>Worth checking</b><ul>${checks.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>` : ""}<div class="nlw-foot">${steps}<span class="nlw-gap"></span>${toggle}</div>`;
}
