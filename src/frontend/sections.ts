import { isOn, type Feature } from "../shared/features";
import type { Settings } from "../shared/types";
import { openCount } from "./records";
import { TABS, type StateMsg, type Tab, type Ui } from "./ui";

/** The tabs and their sections. Drawing and navigation both go by this one list. */
interface Section { id: string; name: string; /** Any one of these switched on is enough. */ needs?: Feature[]; /** There only while this holds. */ when?: (msg: StateMsg) => boolean; count?: (msg: StateMsg) => number }
interface TabInfo { mark: string; name: string; needs?: Feature; sections: Section[] }

const LAYOUT: Record<Tab, TabInfo> = {
  status: { mark: "体", name: "Status", sections: [{ id: "body", name: "Body" }, { id: "fight", name: "Fight", when: (m) => !!m.view.state.combat }] },
  sheet: { mark: "忍", name: "Sheet", sections: [{ id: "skills", name: "Skills" }, { id: "gear", name: "Gear" }] },
  jutsu: { mark: "術", name: "Jutsu", sections: [{ id: "learned", name: "Learned", count: (m) => m.view.jutsu.filter((j) => j.learned).length }, { id: "stored", name: "Stored", count: (m) => m.view.jutsu.filter((j) => !j.learned).length }] },
  people: { mark: "人", name: "People", sections: [{ id: "now", name: "Here now", needs: ["cast"] }, { id: "people", name: "Databook", needs: ["people"] }, { id: "wanted", name: "Bingo Book", needs: ["bingo"] }] },
  map: { mark: "地", name: "Map", needs: "map", sections: [] },
  story: { mark: "話", name: "Story", sections: [{ id: "now", name: "Now" }, { id: "missions", name: "Missions", count: (m) => openCount(m, ["mission", "undertaking", "operation"]) }, { id: "news", name: "Events", needs: ["news"] }, { id: "world", name: "World", needs: ["news", "road"] }, { id: "ledger", name: "Ledger" }] },
  settings: { mark: "設", name: "Settings", sections: [{ id: "saves", name: "Saves" }, { id: "features", name: "Features" }, { id: "options", name: "Options" }] },
};

const allowed = (s: Settings) => (x: Section) => !x.needs || x.needs.some((f) => isOn(s, f));
/** The tabs with something on them, going by what the player has turned off. */
export const tabsOn = (s: Settings): Tab[] => TABS.filter((t) => { const { needs, sections } = LAYOUT[t]; return (!needs || isOn(s, needs)) && (!sections.length || sections.some(allowed(s))); });
/** Until the chat has a header, only Settings has anything to divide. */
export const sectionsOf = (tab: Tab, msg: StateMsg): Section[] => (tab !== "settings" && !msg.view.state.header ? [] : LAYOUT[tab].sections.filter((x) => allowed(msg.settings)(x) && (!x.when || x.when(msg))));
/** The section on show: the one picked last, or the first. Empty on a tab without any. */
export function sectionOf(ui: Pick<Ui, "tab" | "sec">, msg: StateMsg | null, tab = ui.tab): string {
  const all = msg ? sectionsOf(tab, msg) : [];
  return (all.find((x) => x.id === ui.sec[tab]) ?? all[0])?.id ?? "";
}
/** What Back says on a page opened from here. */
export const placeName = (at: { tab: Tab; sec: string }): string => LAYOUT[at.tab].sections.find((x) => x.id === at.sec)?.name ?? LAYOUT[at.tab].name;
/** Leaves whatever the player has turned off. */
export const leaveOff = (ui: Pick<Ui, "tab" | "person">, s: Settings): Pick<Ui, "tab" | "person"> => ({ tab: tabsOn(s).includes(ui.tab) ? ui.tab : "status", person: isOn(s, "people") ? ui.person : null });

/** The filled seals: grave conditions, and one for Raw wounds. */
export const urgentCount = (msg: StateMsg) => msg.view.conditions.filter((c) => c.grave).length + Number(!!msg.view.state.header?.wounds.some((w) => w.tag === "Raw"));
export function renderTabs(ui: Pick<Ui, "tab">, msg: StateMsg | null, tabs: readonly Tab[] = TABS): string {
  const urgent = msg ? urgentCount(msg) : 0, fight = !!msg?.view.state.combat;
  const note = (t: Tab) => (t !== "status" ? "" : fight && ui.tab !== "status" ? `<em class="fight" title="A fight is on">戦</em>` : urgent ? `<em title="${urgent} urgent">${urgent}</em>` : "");
  return `<div class="nlw-tabs" role="tablist">${tabs.map((t) => `<button type="button" role="tab" data-act="tab" data-tab="${t}" aria-selected="${ui.tab === t}" tabindex="${ui.tab === t ? 0 : -1}"><span aria-hidden="true">${LAYOUT[t].mark}</span>${LAYOUT[t].name}${note(t)}</button>`).join("")}</div>`;
}
/** A tab with one section left needs no bar. */
export function renderSections(ui: Pick<Ui, "tab" | "sec">, msg: StateMsg | null): string {
  const all = msg ? sectionsOf(ui.tab, msg) : [], at = sectionOf(ui, msg);
  return all.length < 2 ? "" : `<div class="nlw-secs" role="tablist" aria-label="${LAYOUT[ui.tab].name} sections">${all.map((x) => { const n = x.count?.(msg!); return `<button type="button" role="tab" data-act="sec" data-sec="${x.id}" aria-selected="${x.id === at}" tabindex="${x.id === at ? 0 : -1}">${x.name}${n ? `<small>${n}</small>` : ""}</button>`; }).join("")}</div>`;
}
