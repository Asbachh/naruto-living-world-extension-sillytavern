import type { SpindleFrontendContext } from "lumiverse-spindle-types";
import { clashFrom, clashOf, type Clash } from "./frontend/clash";
import { STYLES } from "./frontend/styles";
import { fillShelf, hide, openShelf, receive, refuse } from "./frontend/shelf";
import { applyView, AT_HOME, clampView, frameOf, freePictures, goBack, goInside, goTo, searchResults, settle, viewOf, withView, type MapUi } from "./frontend/map";
import { empty } from "./frontend/parts";
import { leaveOff, renderSections, renderTabs, sectionOf, tabsOn } from "./frontend/sections";
import { foundOptions } from "./frontend/tabs/jutsu";
import { SIZES, SORTS, TABS, type Size, type StateMsg, type Tab, type Ui } from "./frontend/ui";
import { mapOf, render, renderFoot, renderHud, renderPill } from "./frontend/view";
import type { CatalogEntry } from "./shared/catalog";
import { natureOf } from "./shared/clash";
import { ALL_ON } from "./shared/features";
import type { Layer } from "./shared/places";
import { isNarutoCard } from "./shared/parse";
import type { BackendToFrontend, FrontendToBackend } from "./shared/protocol";
import { STATS, type Region, type Settings } from "./shared/types";

const UI_KEY = "shinobi_chronicle.ui.v1";
const OPEN: Record<Size, { width: number; height: number }> = { small: { width: 350, height: 520 }, medium: { width: 420, height: 660 }, large: { width: 540, height: 860 } };
const PILL = { width: 260, height: 42 };

interface Prefs { collapsed: boolean; tab: Tab; /** The tabs last shown, for the moment before the settings arrive. */ tabs?: Tab[]; size: Size; sort: Ui["sort"]; open: Record<string, boolean>; sec: Ui["sec"]; x?: number; y?: number }

function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(UI_KEY) ?? "{}") as Partial<Prefs>;
    return { collapsed: !!p.collapsed, tab: TABS.includes(p.tab as Tab) ? (p.tab as Tab) : "status", size: SIZES.find((s) => s === p.size) ?? "medium", sort: SORTS.find((s) => s === p.sort) ?? "Rank", open: p.open && typeof p.open === "object" ? p.open : {}, sec: p.sec && typeof p.sec === "object" ? p.sec : {}, tabs: Array.isArray(p.tabs) && p.tabs.includes("settings") ? TABS.filter((t) => p.tabs!.includes(t)) : undefined, x: p.x, y: p.y };
  } catch {
    return { collapsed: false, tab: "status", size: "medium", sort: "Rank", open: {}, sec: {} };
  }
}

const whereabouts = (m: StateMsg | null) => [m?.view.state.header?.transit, ...(m?.view.state.header?.place ?? [])].join("→");
const viewport = () => ({ w: window.innerWidth || 1024, h: window.innerHeight || 768 });
function sizeFor(collapsed: boolean, size: Size) {
  const { w, h } = viewport();
  return collapsed ? PILL : { width: Math.min(OPEN[size].width, w - 16), height: Math.min(OPEN[size].height, h - 96) };
}
function clampPos(x: number, y: number, size: { width: number; height: number }) {
  const { w, h } = viewport();
  return { x: Math.max(8, Math.min(x, w - size.width - 8)), y: Math.max(8, Math.min(y, h - size.height - 8)) };
}

export function setup(ctx: SpindleFrontendContext) {
  const prefs = loadPrefs();
  const size = sizeFor(prefs.collapsed, prefs.size);
  const widget = ctx.ui.createFloatWidget({
    ...size, initialPosition: clampPos(prefs.x ?? 16, prefs.y ?? 80, size), snapToEdge: false, tooltip: "Shinobi Chronicle",
  });
  /** Out of sight until a chat turns out to be the Naruto bot's. */
  let here = false;
  widget.setVisible(here);
  const show = (on: boolean) => { if (on !== here) widget.setVisible((here = on)); };
  const root = widget.root;
  root.style.height = "100%"; // the host leaves it at auto height, and then nothing scrolls
  const style = document.createElement("style");
  style.textContent = STYLES;
  const shell = document.createElement("div");
  shell.className = "nlw";
  root.replaceChildren(style, shell);

  const ui: Ui = { tab: prefs.tab, sec: { ...prefs.sec, status: "body" }, filter: "", heard: "", sort: prefs.sort, ready: false, open: prefs.open, size: prefs.size, part: null, person: null, from: null, poster: null, village: "", undo: null, editing: null, clash: null, notice: "", confirming: null, map: { ...AT_HOME } };
  let chatId: string | null = null;
  /** The open chat's card has the Naruto card's name. */
  let named = false;
  let viewTurn: number | undefined;
  let last: StateMsg | null = null;
  /** The last state as text, to tell when a refresh brings nothing new. */
  let shown = "";
  let message = "Loading…";
  let disposed = false;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  /** An edit was sent; keep its form open until the backend accepts it. */
  let pending = false;
  /** How far down each section, and each person's page, was left. */
  const scrolls = new Map<string, number>();
  const pageKey = () => (ui.tab === "people" && ui.person ? `page/${ui.person}` : `${ui.tab}/${sectionOf(ui, last)}`);
  const scroller = () => shell.querySelector<HTMLElement>(".nlw-scroll")!;
  const keepScroll = () => void scrolls.set(pageKey(), scroller().scrollTop);
  const backToScroll = () => { scroller().scrollTop = scrolls.get(pageKey()) ?? 0; };

  const send = (msg: FrontendToBackend) => ctx.sendToBackend(msg);
  const persist = () => {
    try {
      localStorage.setItem(UI_KEY, JSON.stringify({ ...prefs, tab: ui.tab, size: ui.size, sort: ui.sort, open: ui.open, sec: ui.sec }));
    } catch { /* private window: position just isn't remembered */ }
  };
  function applyFilter(): void {
    const q = shell.querySelector("[data-filter]") ? ui.filter.trim().toLowerCase() : "";
    let shown = 0;
    for (const el of shell.querySelectorAll<HTMLElement>("[data-search-text]")) {
      // In the databook "sand" is a village, not the middle of a thousand.
      el.hidden = !!q && !el.dataset.searchText!.includes("words" in el.dataset ? ` ${q}` : q);
      if (!el.hidden) shown++;
    }
    // A match in a folded arc has to be seen. Emptying the box folds it again.
    for (const d of shell.querySelectorAll<HTMLDetailsElement>(".nlw-arc")) d.open = q ? !!d.querySelector("[data-search-text]:not([hidden])") : !!ui.open[d.dataset.fold!];
    const none = shell.querySelector<HTMLElement>("[data-none]");
    if (none) none.hidden = !q || shown > 0;
  }

  function paint(): void {
    if (prefs.collapsed) {
      shell.innerHTML = renderPill(last);
      return;
    }
    const top = shell.querySelector(".nlw-scroll")?.scrollTop ?? 0, ticked = shell.querySelector<HTMLElement>("[data-setting]:focus")?.dataset.setting;
    shell.innerHTML = `${renderHud(last)}${renderTabs(ui, last, prefs.tabs)}${renderSections(ui, last)}<div class="nlw-scroll">${last ? render(last, ui) : empty(message)}</div>${renderFoot(last, !!ui.open.checks)}`;
    shell.querySelector(".nlw-scroll")!.scrollTop = top;
    if (ticked) shell.querySelector<HTMLElement>(`[data-setting="${ticked}"]`)?.focus({ preventScroll: true });
    applyFilter();
    sizeMap();
  }

  /** Scroll so that this is at the top. A page that Lumiverse has zoomed measures larger than it scrolls. */
  function toTop(el: Element, view = scroller()): void {
    const box = view.getBoundingClientRect(), zoom = box.height / view.offsetHeight || 1;
    view.scrollTop += (el.getBoundingClientRect().top - box.top) / zoom - 8;
  }
  /** A long form just closed; stay with the card it belonged to. */
  function keepSight(target: string): void {
    const view = shell.querySelector<HTMLElement>(".nlw-scroll"), card = [...shell.querySelectorAll<HTMLElement>("[data-act=edit]")].find((b) => b.dataset.target === target)?.closest<HTMLElement>("li");
    if (!view || !card) return;
    const a = view.getBoundingClientRect(), b = card.getBoundingClientRect();
    if (b.top < a.top || b.top > a.bottom - 80) toTop(card, view);
  }
  /** Open a folding section and bring it to the top of the page. */
  function showFold(id: string): void {
    const fold = shell.querySelector<HTMLDetailsElement>(`[data-fold="${id}"]`);
    if (!fold) return;
    fold.open = true;
    toTop(fold);
    fold.querySelector<HTMLElement>("summary")?.focus({ preventScroll: true });
  }
  /* ---------- the fight guide's comparison ---------- */

  /** What the jutsu book last found, and whether the enemy's technique is still being typed. */
  let found: CatalogEntry[] = [];
  let naming = false;
  function setClash(change: Partial<Clash>, focus: string): void {
    ui.clash = { ...clashOf(last!.view, ui.clash), ...change };
    paint();
    shell.querySelector<HTMLElement>(`.nlw-cl ${focus}`)?.focus({ preventScroll: true });
  }
  /** Take the rank and nature from the book once the typed name is one of its techniques. */
  function matchClash(): void {
    const e = naming && ui.clash && found.find((x) => x.name.toLowerCase() === ui.clash!.name.trim().toLowerCase());
    if (!e) return;
    naming = false;
    setClash({ name: e.name, rank: e.rank, nature: natureOf(e.nature) }, "[data-clash-name]");
  }

  /* ---------- map ---------- */

  const mapInfo = () => mapOf(last);
  const mapSvg = () => shell.querySelector<SVGSVGElement>(".nlw-atlas__svg");
  function sizeMap(): void {
    const svg = mapSvg();
    const info = mapInfo();
    if (svg && info) applyView(svg, viewOf(info, ui.map), { width: svg.clientWidth, height: svg.clientHeight });
  }
  /** Move or zoom without repainting. `at` is the point that stays still, from -0.5 to 0.5 of the box. */
  function moveMap(dx: number, dy: number, zoom = 1, at = { x: 0, y: 0 }): void {
    const svg = mapSvg();
    const info = mapInfo();
    if (!svg || !info) return;
    const v = viewOf(info, ui.map);
    const ratio = svg.clientHeight / (svg.clientWidth || 1);
    const frame = frameOf(info, ui.map);
    const w = clampView(frame, { ...v, w: v.w / zoom }).w;
    ui.map = withView(ui.map, clampView(frame, { x: v.x + dx + at.x * (v.w - w), y: v.y + dy + at.y * ratio * (v.w - w), w }));
    sizeMap();
  }
  function pickPlace(name: string): void {
    const info = mapInfo();
    if (!info) return;
    const view = viewOf(info, ui.map); // the part of the map to come back to
    const to = goTo(ui.map.layer, name, view, info);
    openMap(to.layer !== ui.map.layer ? to : { ...ui.map, view, pick: name, plan: to.plan });
  }
  /** Rooms are picked on the plan itself, so the page stays where it is. */
  function pickRoom(name: string | null): void {
    if (!ui.map.plan) return;
    ui.map = { ...ui.map, plan: { ...ui.map.plan, room: name && name !== ui.map.plan.room ? name : null } };
    paint();
    if (name) [...shell.querySelectorAll<SVGGElement>(".room")].find((g) => g.dataset.room === name)?.focus({ preventScroll: true });
    else shell.querySelector<HTMLElement>('[data-act="map.back"]')?.focus({ preventScroll: true });
  }
  const focusPlace = (name: string) =>
    [...shell.querySelectorAll<SVGGElement>("[data-place]")].find((g) => g.dataset.place === name)?.focus({ preventScroll: true });
  /** Go into a place or back out of it; the map is above the card its links sit in. */
  function openMap(to: MapUi, left?: string): void {
    ui.map = to;
    paint();
    shell.querySelector(".nlw-scroll")!.scrollTop = 0;
    shell.querySelector(".nlw-atlas")?.classList.add(left ? "out" : "in");
    if (left) focusPlace(left);
    // Keep the keyboard inside the window, so Escape still goes back.
    if (!shell.contains((shell.getRootNode() as Document).activeElement)) shell.querySelector<HTMLElement>('[data-act="map.back"],[data-act="map.inside"]')?.focus({ preventScroll: true });
  }

  const fingers = new Map<number, { x: number; y: number }>();
  let dragged = 0;
  const onMapDown = (e: PointerEvent) => {
    const box = (e.target as Element).closest("[data-map]");
    if (!box || (e.target as Element).closest("button") || e.button !== 0) return;
    e.preventDefault(); // tells the host this press isn't a window drag
    if (!fingers.size) dragged = 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onMapMove = (e: PointerEvent) => {
    const was = fingers.get(e.pointerId);
    const svg = mapSvg();
    const info = mapInfo();
    if (!was || !svg || !info) return;
    const box = svg.getBoundingClientRect();
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    const unit = viewOf(info, ui.map).w / (box.width || 1);
    const share = other ? 0.5 : 1; // two fingers each move the middle by half
    dragged += Math.hypot(e.clientX - was.x, e.clientY - was.y);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dragged < 4) return;
    const gap = other ? Math.hypot(was.x - other.x, was.y - other.y) : 0;
    const zoom = other && gap > 10 ? Math.hypot(e.clientX - other.x, e.clientY - other.y) / gap : 1;
    const mid = other ? { x: ((e.clientX + other.x) / 2 - box.left) / box.width - 0.5, y: ((e.clientY + other.y) / 2 - box.top) / box.height - 0.5 } : undefined;
    moveMap(-(e.clientX - was.x) * unit * share, -(e.clientY - was.y) * unit * share, zoom, mid);
  };
  const onMapUp = (e: PointerEvent) => void fingers.delete(e.pointerId);
  const onWheel = (e: WheelEvent) => {
    const svg = (e.target as Element).closest("[data-map]") && mapSvg();
    if (!svg) return;
    e.preventDefault();
    const box = svg.getBoundingClientRect();
    moveMap(0, 0, Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) / 400), { x: (e.clientX - box.left) / box.width - 0.5, y: (e.clientY - box.top) / box.height - 0.5 });
  };

  /** Portraits arrive one by one; draw them together, and never over a half-filled form. */
  let hanging: ReturnType<typeof setTimeout> | undefined;
  let listed = false;
  function hang(): void {
    clearTimeout(hanging);
    hanging = setTimeout(() => { if (!disposed && last && (!ui.editing || !shell.querySelector(".nlw-form"))) paint(); }, 60);
  }
  const onError = (e: Event) => {
    const { portrait, persona } = (e.target as HTMLElement).dataset ?? {};
    if (persona) hide(persona);
    if (persona || (portrait && refuse(portrait))) hang();
  };

  function request(): void {
    const { chatId: next, characterId } = ctx.getActiveChat();
    if (!next) show(false);
    if (next !== chatId) {
      chatId = next;
      last = null;
      shown = "";
      viewTurn = undefined;
      pending = false;
      Object.assign(ui, { editing: null, notice: "", confirming: null, part: null, filter: "", clash: null, map: { ...AT_HOME } });
      message = "Loading…";
      named = false;
      paint();
      if (next && characterId) void lookUp(next, characterId);
    }
    if (chatId) send({ type: "nlw:get", chatId, turn: viewTurn, named });
  }

  /** Lumiverse lets a window read the open chat's card without a permission. If it can't, the chat's text still tells. */
  async function lookUp(chat: string, characterId: string): Promise<void> {
    const card = (await ctx.characters?.get(characterId).catch(() => null)) as { name?: unknown } | null | undefined;
    if (disposed || chat !== chatId || !isNarutoCard(card?.name)) return;
    named = true;
    send({ type: "nlw:get", chatId: chat, turn: viewTurn, named });
  }

  /** Several events follow one reply; ask once, and not at all while the page is out of sight. */
  let asking: ReturnType<typeof setTimeout> | undefined;
  let missed = false;
  function refresh(): void {
    missed = document.hidden;
    clearTimeout(asking);
    if (!missed) asking = setTimeout(request, 150);
  }
  const onSight = () => { if (missed && !document.hidden) refresh(); };

  function collapse(collapsed: boolean): void {
    prefs.collapsed = collapsed;
    const next = sizeFor(collapsed, ui.size);
    widget.setSize(next.width, next.height);
    const at = widget.getPosition();
    const pos = clampPos(at.x, at.y, next);
    widget.moveTo(pos.x, pos.y);
    Object.assign(prefs, pos);
    persist();
    paint();
    shell.querySelector<HTMLButtonElement>("button")?.focus();
  }

  function fail(text: string): void {
    pending = false;
    const slot = shell.querySelector<HTMLElement>(".nlw-form [role=alert]");
    if (slot) {
      slot.textContent = text;
      slot.hidden = false;
      return;
    }
    ui.notice = text;
    message = text;
    paint();
  }

  /** Put a card command in the message box; the player sends it. */
  async function say(text: string, brief = `"${text}" is`): Promise<void> {
    if (ctx.composer?.getState().mounted) {
      if (ctx.composer.getState().text.trim()) return fail("The message box already has text. Clear it, then try again.");
      ctx.composer.setText(text);
      ctx.composer.focus();
      ui.notice = `${brief} in the message box. Change it if you like, then send it.`;
    } else ui.notice = `Send "${text}" in the chat.`;
    if (!disposed) paint();
  }

  async function useSave(text: string, use: "resume" | "copy"): Promise<void> {
    if (use === "resume" && ctx.composer?.getState().mounted) {
      if (ctx.composer.getState().text.trim()) return fail("The message box already has text. Clear it, then press Resume again.");
      ctx.composer.setText(text);
      ctx.composer.focus();
      ui.notice = "The save is in the message box. Send it to continue from there.";
    } else {
      try {
        await navigator.clipboard.writeText(text);
        ui.notice = use === "resume" ? "Copied. Paste it into a new chat and send it." : "Save copied.";
      } catch {
        return fail("The browser blocked copying. Allow clipboard access and try again.");
      }
    }
    if (!disposed) paint();
  }

  const offs: Array<() => void> = [
    // A resumed save carries this extension's own block; keep it out of the chat view.
    ctx.messages.registerTagInterceptor({ tagName: "shinobi", removeFromMessage: true }, () => {}),
    ctx.onBackendMessage((raw) => {
      if (disposed) return;
      const msg = raw as BackendToFrontend;
      switch (msg.type) {
        case "nlw:state":
          if (msg.chatId !== chatId) return;
          if (!listed || !last) send({ type: "nlw:portraits" });
          show(true);
          // The scene moved: let the map follow it again.
          if (whereabouts(msg) !== whereabouts(last)) ui.map = { ...AT_HOME };
          if (last && last.turn !== msg.turn) ui.clash = null; // a new exchange, a new technique
          const known = new Set(last?.edits.map((x) => x.id));
          const text = JSON.stringify(msg);
          const same = text === shown && !pending;
          shown = text;
          const fighting = !!msg.view.state.combat, turned = fighting !== !!last?.view.state.combat;
          last = msg;
          if (same) return; // nothing to redraw
          // A fight opens its own section once, and takes it away again when it's over.
          if (turned) ui.sec.status = fighting ? "fight" : "body";
          Object.assign(ui, leaveOff(ui, msg.settings));
          const tabs = tabsOn(msg.settings);
          if (`${tabs}` !== `${prefs.tabs}`) { prefs.tabs = tabs; persist(); }
          const place = mapInfo();
          if (place) ui.map = settle(place, ui.map);
          const was = pending ? ui.editing : null;
          if (pending) {
            pending = false;
            ui.editing = null;
            // An import finishes here too, and adds no edit.
            ui.undo = msg.edits.find((x) => !known.has(x.id))?.id ?? null;
            if (ui.undo) ui.notice = "Edit saved.";
          }
          // Don't wipe a half-filled form; it repaints when the form closes.
          if (!ui.editing || !shell.querySelector(".nlw-form")) {
            paint();
            if (turned && ui.tab === "status") scroller().scrollTop = 0;
          }
          const opened = shell.querySelector<HTMLElement>(".nlw-slip.fresh, .nlw-doors.fresh");
          if (opened) { ui.seal = null; opened.focus({ preventScroll: true }); }
          if (was) keepSight(was);
          break;
        case "nlw:away":
          if (msg.chatId !== chatId || named) return;
          last = null;
          shown = "";
          show(false);
          break;
        case "nlw:changed": if (msg.chatId === null || msg.chatId === chatId) refresh(); break;
        case "nlw:save.text": void useSave(msg.text, msg.use); break;
        case "nlw:found": {
          const list = shell.querySelector("#nlw-found");
          if (list) list.innerHTML = foundOptions(msg.results);
          found = msg.results;
          matchClash();
          break;
        }
        case "nlw:portraits": listed = true; if (fillShelf(msg.files)) hang(); break;
        case "nlw:portrait": receive(msg.path, msg.data); hang(); break;
        case "nlw:notice": ui.notice = msg.message; if (!ui.editing) paint(); break;
        case "nlw:error": fail(msg.message); break;
      }
    }),
    widget.onDragEnd((pos) => {
      Object.assign(prefs, { x: pos.x, y: pos.y });
      persist();
    }),
  ];
  for (const [event, run] of [["CHAT_SWITCHED", request], ["GENERATION_ENDED", refresh]] as const) {
    try {
      offs.push(ctx.events.on(event, run));
    } catch { /* not offered by this host; backend pushes still refresh */ }
  }

  function edit(lines: string[]): void {
    if (!chatId) return;
    pending = true;
    viewTurn = undefined;
    send({ type: "nlw:edit", chatId, lines });
  }

  /** Show a body part's wounds beside the figure; picking it again brings the conditions back. */
  function pickPart(part: Region): void {
    ui.part = ui.part === part ? null : part;
    paint();
    shell.querySelector<SVGGElement>(`.part[data-part="${part}"]`)?.focus({ preventScroll: true });
  }

  /** Let the paper down when a player opens a scroll; repaints leave open ones alone. */
  function unroll(scroll: HTMLDetailsElement): void {
    requestAnimationFrame(() => {
      const paper = scroll.querySelector<HTMLElement>(".nlw-scroll-j__paper>*");
      if (!scroll.open || !paper || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
      paper.animate([{ height: "0px", paddingTop: "0px", paddingBottom: "0px" }, { height: `${paper.offsetHeight}px` }], { duration: 240, easing: "ease-out" });
    });
  }

  const onClick = (e: Event) => {
    const scroll = (e.target as HTMLElement).closest("summary.nlw-scroll-j__top")?.parentElement as HTMLDetailsElement | undefined;
    if (scroll) return void (scroll.open || unroll(scroll));
    const part = (e.target as HTMLElement).closest<SVGGElement>("[data-part]");
    if (part) return pickPart(part.dataset.part as Region);
    const spot = (e.target as HTMLElement).closest<SVGGElement>("[data-place]");
    if (spot) return void (dragged < 4 && pickPlace(spot.dataset.place!));
    const room = (e.target as Element).closest<SVGGElement>("g[data-room]");
    if (room) return void (dragged < 4 && pickRoom(room.dataset.room!));
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-act]");
    if (!b || b.disabled) return;
    const act = b.dataset.act!;
    if (act === "expand" || act === "collapse") return collapse(act === "collapse");
    if (act !== "save.delete") ui.confirming = null;
    ui.notice = "";
    ui.undo = null;
    switch (act) {
      case "tab":
        keepScroll();
        if (b.dataset.sec) ui.sec[b.dataset.tab as Tab] = b.dataset.sec;
        // A second tap on People closes the page that's open. The filter box is shared; a word typed for jutsu shouldn't hide ledger lines.
        if (b.dataset.tab !== ui.tab) ui.filter = "";
        else if (ui.person) Object.assign(ui, { person: null, filter: ui.from?.sec === "people" ? ui.filter : "" });
        Object.assign(ui, { tab: b.dataset.tab as Tab, editing: null });
        persist();
        paint();
        backToScroll();
        if (b.dataset.to) return showFold(b.dataset.to);
        return shell.querySelector<HTMLElement>(`[role=tab][data-tab="${ui.tab}"]`)?.focus();
      case "sec":
        keepScroll();
        ui.sec[ui.tab] = b.dataset.sec!;
        Object.assign(ui, { person: null, editing: null, filter: "" });
        persist();
        paint();
        backToScroll();
        return shell.querySelector<HTMLElement>(`[data-sec="${b.dataset.sec}"][role=tab]`)?.focus();
      case "heard": ui.heard = b.dataset.id!; paint(); return shell.querySelector<HTMLElement>(`[data-act=heard][data-id="${ui.heard}"]`)?.focus({ preventScroll: true });
      case "checks":
        ui.open.checks = !ui.open.checks;
        persist();
        paint();
        return shell.querySelector<HTMLElement>("[data-act=checks]")?.focus();
      case "part.all": ui.part = null; return paint();
      case "who": {
        const name = b.dataset.name!;
        ui.who = b.getAttribute("aria-expanded") === "true" ? null : name;
        paint();
        return [...shell.querySelectorAll<HTMLElement>("[data-act=who]")].find((x) => x.dataset.name === name)?.focus({ preventScroll: true });
      }
      case "page": {
        // From one page to the next, Back still leads to where the first was opened.
        if (ui.tab !== "people" || !ui.person) {
          keepScroll();
          ui.from = { tab: ui.tab, sec: sectionOf(ui, last) };
        }
        ui.sec.people = "people";
        Object.assign(ui, { tab: "people", person: b.dataset.name!, editing: null });
        persist();
        paint();
        scroller().scrollTop = 0;
        return shell.querySelector<HTMLElement>('[data-act="page.back"]')?.focus({ preventScroll: true });
      }
      case "seal":
        ui.seal = { name: b.dataset.name!, slip: Number(b.dataset.slip) };
        return send({ type: "nlw:seal", chatId: chatId!, ...ui.seal, turn: viewTurn });
      case "doors":
        ui.seal = { name: "chapter", slip: Number(b.dataset.chapter) };
        return send({ type: "nlw:doors", chatId: chatId!, turn: viewTurn });
      case "poster": {
        const name = b.dataset.name!;
        ui.poster = ui.poster === name ? null : name;
        paint();
        return [...shell.querySelectorAll<HTMLElement>("[data-act=poster]")].find((x) => x.dataset.name === name)?.focus({ preventScroll: true });
      }
      case "page.back": {
        const name = ui.person, { tab, sec } = ui.from ?? { tab: "people" as Tab, sec: "people" };
        ui.sec[tab] = sec;
        Object.assign(ui, { from: null }, leaveOff({ tab, person: null }, last!.settings));
        persist();
        paint();
        backToScroll();
        return [...shell.querySelectorAll<HTMLElement>("[data-act=page]")].find((x) => x.dataset.name === name)?.focus({ preventScroll: true });
      }
      case "size":
        ui.size = b.dataset.size as Size;
        return collapse(false);
      case "edit": {
        ui.editing = b.dataset.target === "vitals" && ui.editing === "vitals" ? null : b.dataset.target!; // the pencil closes its form too
        if (ui.editing === "vitals") ui.tab = "status"; // its button sits in the HUD, on every tab
        paint();
        return shell.querySelector<HTMLElement>(".nlw-form input,.nlw-form select,.nlw-form textarea")?.focus();
      }
      case "clash": {
        const field = b.dataset.field as "rank" | "nature", value = b.dataset.value!;
        const was = clashOf(last!.view, ui.clash).nature;
        // Another nature means another technique, unless the book didn't know this one's.
        const change = field === "nature" && was && value !== was ? { name: "" } : {};
        return setClash({ [field]: value || null, ...change }, `[data-field="${field}"][data-value="${value}"]`);
      }
      case "clash.from": ui.clash = null; return setClash(clashFrom(last!.view, Number(b.dataset.i)), `[data-i="${b.dataset.i}"]`);
      case "map.go": return openMap(goTo(b.dataset.layer as Layer, b.dataset.name!, undefined, mapInfo()));
      case "map.back": { const { ui: to, left } = goBack(ui.map); return openMap(to, left); }
      case "map.in": return moveMap(0, 0, 1.5);
      case "map.out": return moveMap(0, 0, 1 / 1.5);
      case "map.me": ui.map = ui.map.plan ? withView(ui.map, null) : { ...ui.map, view: null, pick: null }; return paint();
      case "map.inside": { const info = mapInfo(); return info ? openMap(goInside(info, ui.map, b.dataset.name!, b.dataset.room ?? null)) : undefined; }
      case "map.floor": if (ui.map.plan) ui.map = { ...ui.map, plan: { ...ui.map.plan, floor: Number(b.dataset.n), room: null, view: null } }; paint(); return shell.querySelector<HTMLElement>(".nlw-floors [aria-pressed=true]")?.focus({ preventScroll: true });
      case "map.room": return pickRoom(b.dataset.name || null);
      case "cancel": ui.editing = null; return paint();
      case "features.on": return send({ type: "nlw:settings", chatId, patch: ALL_ON });
      case "say": return void say(b.dataset.text!);
      case "line": return edit([b.dataset.line!]);
      case "prev": viewTurn = Math.max(1, (last?.turn ?? 1) - 1); return request();
      case "next": viewTurn = last && last.turn + 1 < last.totalTurns ? last.turn + 1 : undefined; return request();
      case "latest": viewTurn = undefined; return request();
    }
    const id = b.dataset.id;
    if (!id || !chatId) return;
    if (act === "undo") send({ type: "nlw:undo", chatId, id });
    else if (act === "save.resume" || act === "save.copy") send({ type: "nlw:save.open", id, use: act === "save.resume" ? "resume" : "copy" });
    else if (act === "save.delete") {
      if (ui.confirming === id) {
        ui.confirming = null;
        send({ type: "nlw:save.delete", chatId, id });
      } else {
        ui.confirming = id;
        paint();
      }
    }
  };

  /** Edit lines for a form; [] means nothing changed. */
  function linesFor(form: HTMLFormElement): string[] {
    const fd = new FormData(form);
    const v = (k: string) => String(fd.get(k) ?? "").replace(/[|\s]+/g, " ").trim();
    const h = last?.view.state.header;
    switch (form.dataset.form) {
      case "vitals": return [`HP ${v("hp") || 0}/${v("hpmax") || 0}`, ...(fd.has("ck") ? [`CHAKRA ${v("ck") || 0}/${v("ckmax") || 0}`] : [])];
      case "stats": return STATS.filter((s) => Number(v(s)) !== h?.stats[s]).map((s) => `STAT ${s} ${v(s)}`);
      case "jutsu": {
        const name = form.dataset.name ?? v("name");
        if (!name) return [];
        const old = last?.view.jutsu.find((j) => j.name === name);
        const stage = v("stage") === "Studying" ? `Studying ${v("done") || 0}/${v("need") || 3}` : v("stage");
        // Blank fields on a new entry are filled from the jutsu book; on an old one, blank clears.
        const opt = (k: "nature" | "seals" | "from") => (v(k) ? [`${k} ${v(k)}`] : old?.[k] ? [`${k} none`] : []);
        return [["JUTSU " + name, v("rank"), stage, v("base") ? `base ${v("base")}` : "", ...opt("nature"), ...opt("seals"), ...opt("from")].filter(Boolean).join(" | ")];
      }
    }
    return [];
  }

  const onSubmit = (e: Event) => {
    const form = e.target as HTMLFormElement;
    if (!form.dataset.form || !chatId) return;
    e.preventDefault();
    if (form.dataset.form === "save") {
      send({ type: "nlw:save", chatId, label: String(new FormData(form).get("label") ?? ""), turn: viewTurn });
    } else if (form.dataset.form === "import") {
      pending = true;
      send({ type: "nlw:save.import", chatId, text: String(new FormData(form).get("text") ?? "") });
    } else {
      const lines = linesFor(form);
      if (lines.length) edit(lines);
      else fail("Nothing has changed.");
    }
  };
  const onInput = (e: Event) => {
    const el = e.target as HTMLInputElement;
    if (el.matches("[data-filter]")) {
      ui.filter = el.value;
      applyFilter();
    } else if (el.matches("[data-places]")) {
      ui.map.query = el.value;
      shell.querySelector(".nlw-atlas__found")!.innerHTML = searchResults(el.value, mapInfo());
    } else if (el.matches("[data-search]")) {
      if (el.matches("[data-clash-name]")) {
        ui.clash = { ...clashOf(last!.view, ui.clash), name: el.value, by: "" };
        naming = true;
        matchClash();
        if (!naming) return;
      }
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => send({ type: "nlw:search", query: el.value }), 150);
    }
  };
  const onChange = (e: Event) => {
    const el = e.target as HTMLInputElement;
    const key = el.dataset.setting as keyof Settings | undefined;
    if (el.matches("[data-sort]") || el.matches("[data-ready]")) {
      if (el.matches("[data-sort]")) ui.sort = SORTS.find((s) => s === el.value) ?? "Rank";
      else ui.ready = el.checked;
      persist();
      paint();
      return shell.querySelector<HTMLElement>(el.matches("[data-sort]") ? "[data-sort]" : "[data-ready]")?.focus();
    }
    if (el.matches("[data-village]")) {
      ui.village = el.value;
      paint();
      return shell.querySelector<HTMLElement>("[data-village]")?.focus();
    }
    if (el.dataset.clash) return setClash({ [el.dataset.clash]: el.checked }, `[data-clash="${el.dataset.clash}"]`);
    if (key) send({ type: "nlw:settings", chatId, patch: { [key]: el.type === "checkbox" ? el.checked : Number(el.value) } });
  };
  const onKey = (e: Event) => {
    const key = (e as KeyboardEvent).key;
    const spot = (e.target as Element).closest<SVGGElement>("[data-place]");
    if (spot && (key === "Enter" || key === " ")) {
      e.preventDefault();
      return pickPlace(spot.dataset.place!);
    }
    const room = (e.target as Element).closest<SVGGElement>("g[data-room]");
    if (room && (key === "Enter" || key === " ")) {
      e.preventDefault();
      return pickRoom(room.dataset.room!);
    }
    const part = (e.target as Element).closest<SVGGElement>("[data-part]");
    if (part && (key === "Enter" || key === " ")) {
      e.preventDefault();
      return pickPart(part.dataset.part as Region);
    }
    if ((e.target as Element).matches(".nlw-secs [role=tab]") && (key === "ArrowRight" || key === "ArrowLeft")) {
      const all = [...shell.querySelectorAll<HTMLElement>(".nlw-secs [role=tab]")], at = all.indexOf(e.target as HTMLElement);
      return all[(at + (key === "ArrowRight" ? 1 : all.length - 1)) % all.length]!.click();
    }
    if ((e.target as Element).matches(".nlw-tabs [role=tab]") && (key === "ArrowRight" || key === "ArrowLeft")) {
      const tabs = prefs.tabs ?? TABS, to = tabs[(tabs.indexOf(ui.tab) + (key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      return shell.querySelector<HTMLElement>(`[role=tab][data-tab="${to}"]`)?.click();
    }
    if ((e.target as Element).matches("[data-places]")) {
      if (key === "Enter") {
        e.preventDefault(); // or the same press also lands on the Back button of the page it opens
        shell.querySelector<HTMLButtonElement>(".nlw-atlas__found button")?.click();
      }
      if (key === "Escape" && ui.map.query) {
        ui.map.query = "";
        paint();
        shell.querySelector<HTMLElement>("[data-places]")?.focus();
      }
      return;
    }
    if (key === "Escape" && !ui.editing && (ui.tab === "map" || ui.tab === "people")) return shell.querySelector<HTMLElement>('[data-act="map.back"],[data-act="page.back"]')?.click();
    if (key !== "Escape" || !ui.editing) return;
    ui.editing = null;
    paint();
  };
  const onResize = () => {
    const next = sizeFor(prefs.collapsed, ui.size);
    widget.setSize(next.width, next.height);
    const at = widget.getPosition();
    const pos = clampPos(at.x, at.y, next);
    if (pos.x !== at.x || pos.y !== at.y) widget.moveTo(pos.x, pos.y);
    sizeMap();
  };
  const listeners: Array<[string, (e: Event) => void]> = [["click", onClick], ["submit", onSubmit], ["input", onInput], ["change", onChange], ["keydown", onKey]];
  for (const [t, fn] of listeners) shell.addEventListener(t, fn);
  const onFold = (e: Event) => {
    const d = e.target as HTMLDetailsElement;
    if (!d.dataset?.fold || !d.isConnected || ui.open[d.dataset.fold] === d.open) return;
    if (ui.filter.trim() && d.matches(".nlw-arc")) return; // the search opened it, not the player
    ui.open[d.dataset.fold] = d.open;
    persist();
  };
  shell.addEventListener("toggle", onFold, true); // toggle and error don't bubble
  shell.addEventListener("error", onError, true);
  shell.addEventListener("pointerdown", onMapDown);
  shell.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("pointermove", onMapMove);
  window.addEventListener("pointerup", onMapUp);
  window.addEventListener("pointercancel", onMapUp);
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onSight);

  openShelf({ url: ctx.assets && ((path) => ctx.assets!.url(path)), ask: (path) => send({ type: "nlw:portrait", path }) });
  paint();
  request();

  return () => {
    disposed = true;
    clearTimeout(searchTimer);
    clearTimeout(asking);
    clearTimeout(hanging);
    for (const off of offs) off();
    for (const [t, fn] of listeners) shell.removeEventListener(t, fn);
    shell.removeEventListener("toggle", onFold, true);
    shell.removeEventListener("error", onError, true);
    shell.removeEventListener("pointerdown", onMapDown);
    shell.removeEventListener("wheel", onWheel);
    window.removeEventListener("pointermove", onMapMove);
    window.removeEventListener("pointerup", onMapUp);
    window.removeEventListener("pointercancel", onMapUp);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onSight);
    widget.destroy();
    freePictures();
  };
}
