import { beforeEach, describe, expect, test } from "bun:test";
import { createBackendHost, NOTE } from "../src/st/backend-host";
import { start } from "../src/backend";
import type { LoreSettings, StContext, StEntry, StLore } from "../src/st/context";
import { readChat, type StMessage } from "../src/st/messages";
import { before, check, fix, undo, type StSettings } from "../src/st/setup";
import { createStore, fileOf, KEY, pictureUrl } from "../src/st/storage";
import { header, reply, START } from "./fixtures";

const said = (mes: string, date: string, o: Partial<StMessage> = {}): StMessage => ({ mes, name: o.is_user ? "Tester" : "Naruto RPG", is_user: false, is_system: false, send_date: date, ...o });

describe("the chat, as the game reads it", () => {
  test("a message keeps its id when others go and when it is swiped", () => {
    const a = said("one", "d1"), b = said("two", "d2", { swipe_id: 0, swipes: ["two"], swipe_info: [{ send_date: "d2" }] }), c = said("three", "d3");
    expect(readChat([a, b, c]).map((m) => m.id)).toEqual(["d1", "d2", "d3"]);
    expect(readChat([b, c]).map((m) => [m.id, m.index_in_chat])).toEqual([["d2", 0], ["d3", 1]]);
    // SillyTavern gives a swiped message the date of the version on show.
    const swiped = { ...b, mes: "two again", send_date: "d9", swipe_id: 1, swipes: ["two", "two again"], swipe_info: [{ send_date: "d2" }, { send_date: "d9" }] };
    expect(readChat([a, swiped, c])[1]).toEqual({ id: "d2", index_in_chat: 1, content: "two again", is_user: false, swipe_id: 1, swipe_dates: ["d2", "d9"] });
  });
  test("dates that occur twice are told apart, and one that is missing does no harm", () => {
    expect(readChat([said("a", "d"), said("b", "d"), said("c", "d"), { mes: "x" }, {}]).map((m) => m.id)).toEqual(["d", "d#2", "d#3", "undated", "#2"]);
  });
  test("hidden replies still happened; SillyTavern's own notes and tools did not", () => {
    const chat = [said("hidden", "1", { is_system: true }), said("help", "2", { is_system: true, extra: { type: "help" } }), said("note", "3", { extra: { type: "comment" } }), said("tool", "4", { extra: { tool_invocations: [] } }), said("said by nobody", "5", { extra: { type: "narrator" } }), said("last", "6")];
    expect(readChat(chat).map((m) => [m.content, m.index_in_chat, m.is_user])).toEqual([["hidden", 0, false], ["said by nobody", 4, true], ["last", 5, false]]);
  });
});

describe("the settings the bot needs", () => {
  const good: StSettings = { chatCompletion: true, context: 100_000, contextMax: 200_000, reply: 2_000, lore: 100, loreCap: 0, recursive: true, steps: 0, rules: true, book: true };
  const ids = (o: Partial<StSettings>) => check({ ...good, ...o }).map((f) => f.id);
  test("good ones pass, and more than enough is good", () => {
    expect([ids({}), ids({ context: 1_000_000, contextMax: 1_000_000, reply: 32_000 }), ids({ context: 64_000 }), ids({ context: 300_000, lore: 25 }), ids({ loreCap: 90_000 }), ids({ steps: 5 })]).toEqual([[], [], [], [], [], []]);
  });
  test("a fresh SillyTavern fails on nearly all of them, and one change puts them right", () => {
    const fresh: StSettings = { chatCompletion: true, context: 4_095, contextMax: 200_000, reply: 300, lore: 25, loreCap: 0, recursive: false, steps: 0, rules: false, book: false };
    const found = check(fresh), change = fix(found);
    expect(found.map((f) => f.id)).toEqual(["context", "reply", "book", "rules", "lore", "recursive"]);
    expect(change).toEqual({ context: 100_000, reply: 2_000, book: true, rules: true, lore: 100, recursive: true });
    expect(check({ ...fresh, ...change })).toEqual([]);
    // Back again: the attached lorebook stays, and so does anything the player has changed since.
    const was = before(fresh, change);
    expect(was).toEqual({ context: 4_095, reply: 300, rules: false, lore: 25, recursive: false });
    expect(undo({ ...fresh, ...change }, was, change)).toEqual(was);
    expect(undo({ ...fresh, ...change, context: 128_000 }, was, change)).toEqual({ reply: 300, rules: false, lore: 25, recursive: false });
  });
  test("the context goes as far as the model does, and where it can't, the player is told", () => {
    const at = (o: Partial<StSettings>) => check({ ...good, ...o }).find((f) => f.id === "context")!;
    expect(at({ context: 32_000, contextMax: 65_536 }).change).toEqual({ context: 65_536 });
    expect(at({ context: 8_000, contextMax: 32_000 })).toMatchObject({ change: null, todo: expect.stringContaining("limit is 32,000") });
    expect(at({ context: 8_192, chatCompletion: false })).toMatchObject({ change: null, todo: expect.stringContaining("as far as your model goes") });
  });
  test("nothing is ever lowered, except limits that are in the way", () => {
    for (const context of [1_000, 63_999, 64_000, 200_000]) for (const reply of [100, 1_999, 8_000]) for (const lore of [1, 40, 99, 100]) for (const loreCap of [0, 5_000, 80_000]) for (const steps of [0, 1, 9]) {
      const s = { ...good, context, reply, lore, loreCap, steps }, c = fix(check(s)), next = { ...s, ...c };
      expect([next.context >= context, next.reply >= reply, next.lore >= lore, next.loreCap === 0 || next.loreCap === loreCap, next.steps === 0 || next.steps === steps]).toEqual([true, true, true, true, true]);
      expect(check(next)).toEqual([]);
    }
  });
});

/** A SillyTavern server that only knows files and pictures. */
const files = new Map<string, string>(), pictures = new Map<string, string[]>(), asked: string[] = [];
let down = 0;
globalThis.fetch = (async (url: string, o: RequestInit = {}) => {
  asked.push(`${o.method ?? "GET"} ${url}`);
  if (down) return new Response("", { status: down });
  const body = o.body ? JSON.parse(String(o.body)) : null, json = (x: unknown) => new Response(JSON.stringify(x));
  if (url === "/api/files/verify") return json(Object.fromEntries(body.urls.map((u: string) => [u, files.has(u)])));
  if (url === "/api/files/upload") { if (!/^[a-zA-Z0-9_\-.]+$/.test(body.name)) return new Response("", { status: 400 }); files.set(`/user/files/${body.name}`, new TextDecoder().decode(Uint8Array.from(atob(body.data), (c) => c.charCodeAt(0)))); return json({}); }
  if (url === "/api/files/delete") return new Response("", { status: files.delete(body.path) ? 200 : 404 });
  if (url === "/api/images/folders") return json([...pictures.keys()]);
  if (url === "/api/images/list") return json(pictures.get(body.folder) ?? []);
  return files.has(url) ? new Response(files.get(url)) : new Response("", { status: 404 });
}) as any;

const chatMetadata: Record<string, any> = {}, prompts: Record<string, any> = {};
let chat: StMessage[] = [], open: string | null = "Naruto RPG.png/first chat", saved = 0, uuids = 0;
const st = () => ({
  chat, chatMetadata, extensionPrompts: prompts, getRequestHeaders: () => ({}), uuidv4: () => `uuid-${++uuids}`, saveMetadata: async () => void saved++,
  setExtensionPrompt: (key: string, value: string, position: number, depth: number, scan: boolean, role: number) => void (prompts[key] = { value, position, depth, scan, role }),
}) as unknown as StContext;
const store = createStore(st, () => open);
beforeEach(() => { files.clear(); pictures.clear(); asked.length = 0; down = 0; saved = 0; for (const o of [chatMetadata, prompts]) for (const k of Object.keys(o)) delete o[k]; store.forget(); open = "Naruto RPG.png/first chat"; });

describe("what is kept", () => {
  const get = (path: string) => store.userStorage.getJson<any>(path, { fallback: "nothing" });
  test("files on the server, looked for before they are read, with any letters in them", async () => {
    expect(await get("saves/index.json")).toBe("nothing");
    expect(asked).toEqual(["POST /api/files/verify"]);
    await store.userStorage.setJson("saves/index.json", [{ label: "Day 3 · Chūnin 忍" }]);
    expect([...files.keys()]).toEqual(["/user/files/naruto-living-world_saves_index.json"]);
    expect(await get("saves/index.json")).toEqual([{ label: "Day 3 · Chūnin 忍" }]);
    await store.userStorage.delete("saves/index.json");
    expect([files.size, await get("saves/index.json")]).toEqual([0, "nothing"]);
    await store.userStorage.delete("saves/index.json"); // twice is fine
    expect(fileOf("saves/6f1c-ü x.json")).toBe("naruto-living-world_saves_6f1c-__x.json");
  });
  test("a large save survives", async () => {
    const text = "忍 Rain. ".repeat(60_000);
    await store.userStorage.setJson("saves/x.json", { text });
    expect((await get("saves/x.json")).text === text).toBe(true);
  });
  test("a server that fails is never taken for an empty one", async () => {
    await store.userStorage.setJson("settings.json", { world: false });
    down = 500;
    store.forget();
    expect(get("settings.json")).rejects.toThrow("SillyTavern couldn't");
    expect(store.userStorage.setJson("settings.json", {})).rejects.toThrow("Nothing was changed");
    await Bun.sleep(1);
    down = 0;
    expect(await get("settings.json")).toEqual({ world: false });
  });
  test("what belongs to one chat goes into that chat, and only while it is open", async () => {
    const path = "edits/Naruto_RPG_png_first_chat.json";
    expect([await get(path), chatMetadata]).toEqual(["nothing", {}]); // reading writes nothing
    await store.userStorage.setJson(path, [1]);
    expect([chatMetadata[KEY], await get(path), saved, asked]).toEqual([{ edits: [1] }, [1], 1, []]);
    open = "Naruto RPG.png/second chat";
    expect(get(path)).rejects.toThrow("isn't open");
    expect(store.userStorage.setJson(path, [2])).rejects.toThrow("isn't open");
    await Bun.sleep(1);
    expect(chatMetadata[KEY]).toEqual({ edits: [1] });
  });
  test("portraits: two folders, neither made when it isn't there", async () => {
    expect(await store.storage.list("portraits")).toEqual([]);
    expect(asked).toEqual(["POST /api/images/folders"]);
    pictures.set("naruto-portraits", ["Kakashi Hatake.png"]).set("naruto-portraits-stand-ins", ["Konoha nin.webp"]).set("Naruto RPG", ["x.png"]);
    expect(await store.storage.list("portraits")).toEqual(["portraits/Kakashi Hatake.png", "portraits/stand-ins/Konoha nin.webp"]);
    expect(["portraits/Kakashi Hatake.png", "portraits/stand-ins/Ōnoki #2.webp"].map(pictureUrl)).toEqual(["/user/images/naruto-portraits/Kakashi%20Hatake.png", "/user/images/naruto-portraits-stand-ins/%C5%8Cnoki%20%232.webp"]);
  });
});

describe("a reply, from the message to the note", () => {
  const settings: LoreSettings = { world_info_include_names: true, world_info_depth: 2, world_info_case_sensitive: false, world_info_match_whole_words: true, world_info_budget: 100, world_info_budget_cap: 0, world_info_recursive: true, world_info_max_recursion_steps: 0 };
  const out: any[] = [], { host, hooks } = createBackendHost(st, () => open, () => settings, store, (m) => out.push(m));
  start(host);
  const page = (uid: number, comment: string, key: string, o: Partial<StEntry> = {}): StEntry => ({ uid, world: "Naruto", comment, content: comment, key: [`/${key}/i`], keysecondary: [], selective: false, selectiveLogic: 0, disable: false, constant: false, useProbability: true, probability: 100, scanDepth: null, caseSensitive: null, matchWholeWords: null, ...o });
  const lore = (...characterLore: StEntry[]): StLore => ({ globalLore: [], characterLore, chatLore: [], personaLore: [] });
  const copies = () => chat.map((m) => ({ ...m }));
  const talk = (...t: string[]) => (chat = t.map((mes, i) => said(mes, `d${i}`, { is_user: i % 2 === 0 })));
  const settle = () => Bun.sleep(5);

  test("the note stands before the last message, as the system's, and wakes no lore", async () => {
    talk(START, reply({}, ["K-01 Sora: UNAWARE → TOLD (Iruka)"]), "go");
    await hooks.intercept(copies(), "normal");
    expect(prompts[NOTE]).toMatchObject({ position: 1, depth: 1, scan: false, role: 0 });
    expect(prompts[NOTE].value).toContain("K-01 Sora: TOLD (Iruka)");
    expect(prompts[NOTE].value).toContain("# SCENE STAGING: CH. 4 — ");
    // The bot has that page itself: once it is chosen, the note does without.
    await hooks.loreChosen([page(1, "[SCENE] 4", "x", { content: "# SCENE STAGING: CH. 4 — HATAKE KAKASHI!\nHOW TO STAGE IT: ..." })]);
    expect(prompts[NOTE].value).not.toContain("# SCENE STAGING");
    hooks.ended();
    expect(prompts).toEqual({});
  });
  test("a save's own block is taken out of what the AI gets, not out of the chat", async () => {
    talk(START, `${reply()}\n<shinobi>\nJUTSU Chidori | Stored\n</shinobi>`, "go");
    const sent = copies();
    await hooks.intercept(sent, "normal");
    expect([sent[1]!.mes!.includes("<shinobi>"), chat[1]!.mes!.includes("<shinobi>")]).toEqual([false, true]);
    hooks.ended();
  });
  test("a swiped reply counts for nothing while its replacement is written", async () => {
    talk(START, reply({}, ["K-01 Sora: UNAWARE → TOLD (Iruka)"]), "go", reply({}, ["K-02 Sora: UNAWARE → TOLD (Mizuki)"]));
    await hooks.intercept(copies().slice(0, -1), "swipe");
    expect([/Iruka/, /Mizuki/].map((r) => r.test(prompts[NOTE].value))).toEqual([true, false]);
    hooks.ended();
    await hooks.intercept(copies(), "continue");
    expect([/Iruka/, /Mizuki/].map((r) => r.test(prompts[NOTE].value))).toEqual([true, true]);
    hooks.ended();
  });
  test("Smart pages: out, cut and brought back, for this reply only", async () => {
    talk("hello", reply().replace("Kakashi Hatake, Sakura", "Zabuza Momochi, Sakura"), "go", reply().replace("NS-ARC-01", "NS-ARC-1"), "ok");
    const kakashi = page(1, "[DOSSIER S] Kakashi Hatake", "Kakashi Hatake", { scanDepth: 4, content: "## Arc Evolution\n- **Part I:** Leads Team 7.\n- **Fourth Shinobi World War:** Leads the Third Division." });
    const all = lore(kakashi, page(2, "[DOSSIER A] Zabuza Momochi", "Zabuza", { scanDepth: 4 }), page(3, "[ARC 1] Land of Waves", "LW_CURRENT[^\\n]*NS-ARC-01\\b", { scanDepth: 2 }), page(4, "[RULES]", "x", { constant: true }));
    await hooks.intercept(copies(), "normal");
    await hooks.loreLoaded(all);
    expect(all.characterLore.map((e) => [e.uid, e.constant])).toEqual([[1, false], [3, true], [4, true]]);
    expect(all.characterLore[0]!.content).toContain("Leads Team 7.");
    expect(all.characterLore[0]!.content).not.toContain("Third Division");
    expect(prompts[NOTE].value).toContain("print exactly: LW_CURRENT: NS-ARC-01");
    hooks.ended();
  });
  test("two books may use the same number", async () => {
    talk("hello", reply().replace("Kakashi Hatake, Sakura", "Zabuza Momochi, Sakura"), "go", reply(), "ok");
    const all = lore(page(1, "[DOSSIER A] Zabuza Momochi", "Zabuza", { scanDepth: 4 }));
    all.globalLore.push(page(1, "My own page", "Zabuza", { world: "Mine", scanDepth: 4 }));
    await hooks.intercept(copies(), "normal");
    await hooks.loreLoaded(all);
    expect([all.characterLore.length, all.globalLore.length]).toEqual([0, 1]);
    hooks.ended();
  });
  test("a token count, another extension's question and writing for the player leave everything as it is", async () => {
    talk("hello", reply().replace("Kakashi Hatake, Sakura", "Zabuza Momochi, Sakura"), "go", reply(), "ok");
    const all = () => lore(page(2, "[DOSSIER A] Zabuza Momochi", "Zabuza", { scanDepth: 4 })), counted = all();
    await hooks.loreLoaded(counted); // SillyTavern doesn't say that it only counts; no reply is being written, though
    await hooks.loreChosen([]);
    expect([counted, prompts]).toEqual([all(), {}]);
    await hooks.intercept(copies(), "quiet");
    await hooks.loreLoaded(counted);
    expect([counted, prompts]).toEqual([all(), {}]);
    await hooks.intercept(copies(), "impersonate");
    await hooks.loreLoaded(counted);
    expect([counted.characterLore, prompts]).toEqual([[], {}]);
    hooks.ended();
  });
  test("if something breaks, the reply is written all the same", async () => {
    talk(START, reply(), "go");
    const { error } = console, log: unknown[] = [];
    console.error = (...a) => void log.push(a[0]);
    try {
      down = 500;
      store.forget();
      await hooks.intercept(copies(), "normal");
      await hooks.loreLoaded(lore(page(1, "[ARC 1]", "x")));
      await hooks.loreChosen([]);
    } finally { console.error = error; }
    expect(log.length).toBeGreaterThan(0);
    expect(prompts).toEqual({});
    hooks.ended();
  });
  test("the window hears of changes, and a day that has passed is saved once", async () => {
    talk(START, reply({ day: 5 }));
    out.length = 0;
    hooks.tell("MESSAGE_EDITED");
    hooks.tell("GENERATION_ENDED");
    hooks.tell("GENERATION_ENDED");
    await settle();
    await settle();
    expect(out.filter((m) => m.type === "nlw:changed")).toHaveLength(3);
    expect([...files.keys()].filter((f) => /saves_uuid/.test(f))).toHaveLength(1);
    hooks.receive({ type: "nlw:get", chatId: open });
    await settle();
    expect(out.at(-1)).toMatchObject({ type: "nlw:state", chatId: open });
    hooks.receive({ type: "nlw:edit", chatId: open, lines: ["HP 40/100"] });
    await settle();
    expect(chatMetadata[KEY].edits).toHaveLength(1);
  });
  test("the header alone is no reason to touch a chat without a card", async () => {
    talk("hi", "Hello there.", header().slice(0, 40));
    await hooks.intercept(copies(), "normal");
    expect(prompts).toEqual({});
    hooks.ended();
  });
});
