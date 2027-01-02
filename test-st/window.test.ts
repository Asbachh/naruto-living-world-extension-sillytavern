import { beforeAll, beforeEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import type { Kept } from "../src/st/main";
import type { StMessage } from "../src/st/messages";
import { header, reply, START } from "../test/fixtures";

/** The whole game in a page of its own, with a SillyTavern of a few lines around it. */
const win = new Window({ url: "http://localhost/", width: 1400, height: 900 });
Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, FormData: win.FormData, Element: win.Element, Event: win.Event, requestAnimationFrame: (f: any) => setTimeout(f, 1), matchMedia: () => ({ matches: true }) });
const files = new Map<string, string>();
globalThis.fetch = (async (url: string, o: RequestInit = {}) => {
  const body = o.body ? JSON.parse(String(o.body)) : null, json = (x: unknown) => new Response(JSON.stringify(x));
  if (url === "/api/files/verify") return json(Object.fromEntries(body.urls.map((u: string) => [u, files.has(u)])));
  if (url === "/api/files/upload") { files.set(`/user/files/${body.name}`, new TextDecoder().decode(Uint8Array.from(atob(body.data), (c) => c.charCodeAt(0)))); return json({}); }
  if (url === "/api/images/folders") return json([]);
  if (String(url).endsWith("portraits/list.json")) return json(["Kakashi Hatake (Part I).webp", "Sakura Haruno.webp"]);
  return files.has(url) ? new Response(files.get(url)) : new Response("", { status: 404 });
}) as any;
// The settings are judged elsewhere (st.test.ts); here they all fit.
(globalThis as any).$ = () => ({ val: () => 100_000, attr: () => "200000", prop() {}, trigger() {} });

const on = new Map<string, Set<(...a: any[]) => unknown>>(), prompts: Record<string, any> = {};
const NARUTO = { name: "Naruto RPG — The Living World V0.7.0", avatar: "n.png" }, CLOVER = { name: "Black Clover RPG", avatar: "b.png" }, RENAMED = { name: "My ninja game", avatar: "r.png", data: { first_mes: "Hi.", alternate_greetings: [`Copy this: ${START}`] } };
const names = ["MESSAGE_SENT", "MESSAGE_RECEIVED", "MESSAGE_EDITED", "MESSAGE_DELETED", "MESSAGE_SWIPED", "GENERATION_STARTED", "GENERATION_ENDED", "GENERATION_STOPPED", "WORLDINFO_ENTRIES_LOADED", "WORLD_INFO_ACTIVATED", "PERSONA_CHANGED"];
const c: any = {
  chat: [] as StMessage[], chatMetadata: {}, chatId: "one", groupId: null, characterId: 0, characters: [NARUTO, CLOVER, RENAMED], mainApi: "openai", extensionSettings: { character_allowed_regex: [] }, extensionPrompts: prompts,
  eventSource: { on: (e: string, f: any) => void on.set(e, (on.get(e) ?? new Set()).add(f)), removeListener: (e: string, f: any) => void on.get(e)?.delete(f) }, eventTypes: Object.fromEntries(names.map((n) => [n, n])),
  getRequestHeaders: () => ({}), uuidv4: () => `u${Math.floor(performance.now() * 1000)}`, saveMetadata: async () => {}, saveSettingsDebounced() {}, getWorldInfoNames: () => [], chatCompletionSettings: { openai_max_context: 100_000, openai_max_tokens: 2_000 },
  setExtensionPrompt: (key: string, value: string, position: number, depth: number, scan: boolean, role: number) => void (prompts[key] = { value, position, depth, scan, role }),
};
const settings = { world_info_include_names: true, world_info_depth: 2, world_info_case_sensitive: false, world_info_match_whole_words: true, world_info_budget: 100, world_info_budget_cap: 0, world_info_recursive: true, world_info_max_recursion_steps: 0 };
const say = (...t: string[]) => { c.chat = t.map((mes, i) => ({ mes, name: i % 2 ? "Naruto RPG" : "Tester", is_user: i % 2 === 0, send_date: `d${i}` })); };
const tell = (e: string, ...a: unknown[]) => { for (const f of on.get(e) ?? []) f(...a); };
const settle = () => Bun.sleep(250);
const holder = () => win.document.querySelector<any>("#shinobi-chronicle"), shell = () => holder().shadowRoot.querySelector(".nlw"), seen = () => !!holder() && holder().style.display !== "none";

let game: import("../src/st/main").Game;
const kept: Kept = {};
beforeAll(async () => { game = (await import("../src/st/main")).create({ st: () => c, lore: () => settings, kept: () => kept, attach: async () => {}, persona: () => "sora.png" }); });
beforeEach(() => { game.close(); win.localStorage.clear(); Object.assign(c, { chatMetadata: {}, chatId: "one", characterId: 0 }); files.clear(); });

test("the window opens with the chat, with its seven tabs, the persona and the portraits", async () => {
  say(START, reply());
  game.open();
  expect(seen()).toBe(false); // nothing flashes up before it is known to be this bot's
  await settle();
  expect(seen()).toBe(true);
  const tabs = [...shell().querySelectorAll(".nlw-tabs [role=tab]")].map((t: any) => t.dataset.tab);
  expect(tabs).toEqual([...new Set(tabs)]);
  expect(tabs).toContain("settings");
  expect(tabs).not.toContain("saves");
  for (const tab of tabs) { shell().querySelector(`.nlw-tabs [data-tab="${tab}"]`).click(); expect([tab, shell().querySelector(".nlw-scroll").textContent.trim().length > 5]).toEqual([tab, true]); }
  const html = tabs.map((tab: string) => { shell().querySelector(`.nlw-tabs [data-tab="${tab}"]`).click(); return shell().innerHTML; }).join("\n");
  expect(html).not.toMatch(/lumiverse/i);
  expect(html).toContain("/User Avatars/sora.png");
  expect(html).toMatch(/extensions?[^"]*\/portraits\/Kakashi%20Hatake%20\(Part%20I\)\.webp|portraits\/Kakashi%20Hatake/);
  shell().querySelector('.nlw-tabs [data-tab="settings"]').click();
  shell().querySelector('[data-sec="options"]')?.click();
  expect(shell().textContent).toContain("2 pictures in the portraits folder.");
});
test("an unmarked page shows it too, by the card's name or what the card opens with", async () => {
  for (const [id, want] of [[0, true], [2, true], [1, false]] as const) {
    game.close();
    c.characterId = id;
    say("x", "A blank page.");
    game.open();
    await settle();
    expect([id, seen()]).toEqual([id, want]);
  }
});
test("from one chat to the next: another bot's hides it, and coming back brings it back", async () => {
  say(START, reply({ day: 5 }));
  game.open();
  await settle();
  Object.assign(c, { characterId: 1, chatId: "two", chatMetadata: {} });
  say("hi", header().replace("NS-ARC-01", "BC-ARC-01"));
  game.switched();
  await settle();
  expect(seen()).toBe(false);
  Object.assign(c, { characterId: 0, chatId: "one" });
  say(START, reply({ day: 6 }));
  game.switched();
  await settle();
  expect([seen(), shell().textContent.includes("Day 6")]).toEqual([true, true]);
});
test("closed, it leaves nothing behind", async () => {
  say(START, reply(), "go");
  game.open();
  await settle();
  await game.intercept(c.chat.map((m: StMessage) => ({ ...m })), "normal");
  expect(Object.keys(prompts)).toHaveLength(1);
  game.close();
  expect([holder(), Object.keys(prompts), [...on.values()].reduce((n, s) => n + s.size, 0)]).toEqual([null, [], 0]);
});
test("a reply brings the window up to date", async () => {
  say(START, reply({ hp: "100/100" }));
  game.open();
  await settle();
  c.chat.push({ mes: "go", is_user: true, send_date: "d2" }, { mes: reply({ hp: "35/100" }), is_user: false, send_date: "d3" });
  tell("GENERATION_ENDED");
  await settle();
  expect(shell().querySelector(".nlw-hud").textContent).toContain("35");
});
test("a button writes into the message box and never sends", async () => {
  const text = win.document.createElement("textarea") as any;
  text.id = "send_textarea";
  let sent = 0;
  win.document.body.append(text);
  win.document.addEventListener("submit", () => sent++);
  say(START, reply());
  game.open();
  await settle();
  shell().querySelector('.nlw-tabs [data-tab="settings"]').click();
  const say1 = [...shell().querySelectorAll("[data-act]")].length;
  expect(say1).toBeGreaterThan(3);
  text.value = "";
  shell().insertAdjacentHTML("beforeend", `<button type="button" data-act="say" data-text="STATUS">x</button>`);
  shell().querySelector('[data-act="say"][data-text="STATUS"]').click();
  await settle();
  expect([text.value, sent]).toEqual(["STATUS", 0]);
  text.remove();
});
test("on a phone it starts folded, once, and stays as the player leaves it", async () => {
  const wide = win.innerWidth;
  (win as any).happyDOM.setViewport({ width: 390, height: 800 });
  say(START, reply());
  game.open();
  await settle();
  expect(shell().querySelector(".nlw-pill")).not.toBeNull();
  shell().querySelector(".nlw-pill").click();
  game.close();
  game.open();
  await settle();
  expect(shell().querySelector(".nlw-pill")).toBeNull();
  (win as any).happyDOM.setViewport({ width: wide, height: 900 });
});
