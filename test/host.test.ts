import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import type { LlmMessageDTO } from "lumiverse-spindle-types";
import { leaveOff, renderSections, renderTabs, sectionsOf, tabsOn } from "../src/frontend/sections";
import type { StateMsg, Ui } from "../src/frontend/ui";
import { render, renderHud } from "../src/frontend/view";
import { ALL_ON, FEATURES, isOn, type Feature } from "../src/shared/features";
import { DEFAULT_SETTINGS } from "../src/shared/types";
import { COMBAT, reply, START } from "./fixtures";

type Handler = (payload: any, userId?: string) => any;
let chat: Array<{ id: string; index_in_chat: number; content: string; is_user: boolean; swipe_id?: number; swipe_dates?: number[] }> = [];
const storage = new Map<string, any>();
/** What Lumiverse copied in from the repository. */
const disk = new Map<string, Uint8Array>();
const events = new Map<string, Handler>();
const out: any[] = [];
let interceptor: (m: LlmMessageDTO[], ctx: any) => Promise<any>;
let front: Handler;
/** The hook on the lorebook. Like the real host, this one hands nothing over without the permission. */
let lore: ((ctx: any) => Promise<any>) | null = null;
const granted = new Set(["interceptor", "generation", "chats", "chat_mutation", "ui_panels", "personas", "images"]);
/** The persona in use, by account, and the pictures Lumiverse keeps. */
const personas = new Map<string, { name: string; image_id: string | null }>();
const images = new Map<string, string>();
const gate = (p: string) => { if (!granted.has(p)) throw new Error(`PERMISSION_DENIED: ${p}`); };
let changed: Handler;
let n = 0;

(globalThis as any).spindle = {
  host: { capabilities: { "uuid-v1": 1 } },
  uuid: { v7: async () => `id-${++n}` },
  registerInterceptor: (h: any) => (interceptor = h),
  registerWorldInfoInterceptor: (h: any) => { if (granted.has("generation")) lore = h; },
  permissions: { has: (p: string) => granted.has(p), onChanged: (h: Handler) => (changed = h) },
  personas: { getActive: async (userId: string) => { gate("personas"); return personas.get(userId) ?? null; } },
  images: { get: async (id: string, o: { specificity: string; userId: string }) => { gate("images"); return o.userId === "u" && images.has(id) ? { mime_type: images.get(id), url: `/api/v1/images/${id}?size=${o.specificity}` } : null; } },
  onFrontendMessage: (h: Handler) => (front = h),
  storage: {
    list: async (dir: string) => [...disk.keys()].filter((p) => p.startsWith(`${dir}/`)),
    readBinary: async (p: string) => { if (!disk.has(p)) throw new Error("ENOENT"); return disk.get(p)!; },
  },
  sendToFrontend: (p: unknown) => out.push(structuredClone(p)),
  on: (e: string, h: Handler) => events.set(e, h),
  chat: { getMessages: async () => chat },
  chats: { get: async (id: string, userId?: string) => (id === "c" && userId === owner ? { id } : null) },
  userStorage: {
    getJson: async (p: string, o: any) => (storage.has(p) ? structuredClone(storage.get(p)) : o?.fallback),
    setJson: async (p: string, v: unknown) => void storage.set(p, structuredClone(v)),
    delete: async (p: string) => void storage.delete(p),
  },
};
const setChat = (...t: string[]) => (chat = t.map((content, i) => ({ id: `m${i}`, index_in_chat: i, content, is_user: i % 2 === 0 })));
const history = (): LlmMessageDTO[] => [{ role: "system", content: "preset" }, ...chat.map((m) => ({ role: (m.is_user ? "user" : "assistant") as "user" | "assistant", content: m.content, __isChatHistory: true }))];
/** Who owns the chat the fake host serves. Like the real one, it reads the chat for anybody. */
let owner = "u";
const ctx = (x = {}) => ({ userId: "u", chatId: "c", ...x });
const state = () => out.filter((m) => m.type === "nlw:state").at(-1);
/** A reply of another bot built with the same kit: the same header, another world's token. */
const other = (token: string) => reply({}, ["K-01 Asta: UNAWARE → TOLD (Yami)"]).replace("LW_CURRENT: NS-ARC-01", token).replace("Konohagakure", "Clover Kingdom");

beforeAll(async () => void (await import("../src/backend")));
beforeEach(() => { storage.clear(); out.length = 0; });

describe("backend", () => {
  test("injects one tracker block and strips its own block from saves", async () => {
    setChat(START, reply({}, ["K-01 Sora: UNAWARE → TOLD (Iruka)"]) + "\n<shinobi>\nJUTSU Chidori | Stored\n</shinobi>", "go");
    const r = await interceptor(history(), ctx());
    const at = r.breakdown[0].messageIndex;
    expect(at).toBe(r.messages.length - 2);
    expect(r.messages[at].content).toContain("K-01 Sora: TOLD (Iruka)");
    expect(r.messages.filter((m: any) => m.__isChatHistory && m.content.includes("<shinobi>"))).toHaveLength(0);
  });
  test("the chapter's page goes to the AI only if the bot didn't load it, and the window gets it sealed", async () => {
    setChat(START, reply({}, ["#7101103: ADVANCED (The Eraser: it lands)"]), "go");
    const note = async (more: LlmMessageDTO[] = []) => { const r = await interceptor([...more, ...history()], ctx()); return r.messages[r.breakdown[0].messageIndex].content as string; };
    const book = (n: string): LlmMessageDTO => ({ role: "system", content: `# SCENE STAGING: CH. ${n} — HATAKE KAKASHI!\nHOW TO STAGE IT: ...` });
    expect(await note()).toContain("# SCENE STAGING: CH. 4 — ");
    expect(await note([book("44")])).toContain("# SCENE STAGING: CH. 4 — ");
    expect(await note([book("4")])).not.toContain("# SCENE STAGING");
    expect(await note([book("4")])).toContain("ON NOW, by the ledger: Rooftop Introductions");
    await front({ type: "nlw:get", chatId: "c" }, "u");
    expect(state().chapter.doors).toBeNull();
    expect(state().known.events.find((x: any) => x.title === "The Eraser")).toBeUndefined();
    expect(JSON.stringify(state())).not.toMatch(/Two Bells|SCENE STAGING|waiting room/);
    await front({ type: "nlw:doors", chatId: "c" }, "u");
    expect(state().chapter.doors[0]).toBe("the fourth person in the waiting room");
    await front({ type: "nlw:doors", chatId: "c" }, "u");
    expect(storage.get("seals/c.json")).toEqual(["doors:4"]);
    await front({ type: "nlw:settings", chatId: "c", patch: { scenes: false } }, "u");
    expect(state().chapter).toBeNull();
    expect(await note()).not.toMatch(/MANGA SCENES|SCENE STAGING/);
  });
  test("the AI is told what goes on out of sight, and the window isn't", async () => {
    setChat(START, reply({ day: 5 }, ["OP-ROOT-01: PROPOSED → ACTIVE (Danzō watches Sora)", "K-01 [Danzō]: UNAWARE → SUSPECTED (Sora's seal)"]), "go");
    const note = async () => { const r = await interceptor(history(), ctx()); return r.messages[r.breakdown[0].messageIndex].content; };
    expect(await note()).toContain("THE WORLD OUT OF SIGHT");
    expect(await note()).toContain("OP-ROOT-01");
    await front({ type: "nlw:get", chatId: "c" }, "u");
    expect(state().known.hidden).toBe(2);
    // The two books list what everybody knows of them, and nothing of what they're up to.
    const { book, bingo, fates, ...rest } = state();
    expect(JSON.stringify(rest)).not.toMatch(/Danz|ROOT|OUT OF SIGHT|Orochimaru/);
    // What is in store for them is sealed, and goes by the names in the book.
    expect(Object.keys(fates)).toEqual(book.pages.map((p: { name: string }) => p.name));
    expect(JSON.stringify(Object.values(fates))).not.toMatch(/Danz|ROOT|watches Sora|SUSPECTED|Orochimaru/i);
    expect(JSON.stringify(book)).not.toMatch(/ROOT|watches Sora|SUSPECTED|OUT OF SIGHT/i);
    expect(JSON.stringify(bingo)).not.toMatch(/Danz|ROOT|SUSPECTED|OUT OF SIGHT/i);
    expect(state().known.ahead[0]).toMatchObject({ hint: expect.any(String), title: "" });
    await front({ type: "nlw:settings", chatId: "c", patch: { spoilers: true } }, "u");
    expect(state().known.ahead[0].title).not.toBe("");
    await front({ type: "nlw:settings", chatId: "c", patch: { spoilers: false, world: false } }, "u");
    expect(await note()).not.toContain("THE WORLD OUT OF SIGHT");
    expect(await note()).toContain("OP-ROOT-01"); // the ledger reminder stays
  });
  test("leaves other chats untouched", async () => {
    setChat("hi", "hello <shinobi>x</shinobi>");
    const h = history();
    expect(await interceptor(h, ctx())).toBe(h);
  });
  test("another world's bot with the same kind of header is left alone", async () => {
    for (const token of ["LW_CURRENT: BC-ARC-01", "LW_CURRENT: JJK-ARC-02", "LW_CURRENT: ARC 2", ""]) {
      setChat("Start", other(token), "go");
      const h = history();
      expect(await interceptor(h, ctx())).toBe(h);
      out.length = 0;
      await front({ type: "nlw:get", chatId: "c" }, "u");
      expect(out).toEqual([{ type: "nlw:away", chatId: "c" }]);
      events.get("GENERATION_ENDED")!({ chatId: "c" }, "u");
      await Bun.sleep(5);
      expect([...storage.keys()].filter((k) => k.startsWith("saves/"))).toEqual([]);
    }
  });
  test("one sign of the Naruto bot anywhere in the chat is enough, before or after a garbled header", async () => {
    const bad = reply().replace("LW_CURRENT: NS-ARC-01", "LW_CURRENT: ARC 1"), told = async (...t: string[]) => { setChat(...t); out.length = 0; await front({ type: "nlw:get", chatId: "c" }, "u"); return state()?.view.state.header?.name ?? out[0].type; };
    expect(await told("go", bad)).toBe("nlw:away");
    expect(await told("go", bad, "and?", reply())).toBe("Sora Takahashi");
    expect(await told(START, bad)).toBe("Sora Takahashi");
    // Looking back at a reply from before the sign.
    setChat("go", bad, "and?", reply({ day: 4 })); out.length = 0;
    await front({ type: "nlw:get", chatId: "c", turn: 1 }, "u");
    expect([state().turn, state().view.state.header.day]).toEqual([1, 3]);
    expect(await told("Naruto_Character_Creator", bad)).toBe("Sora Takahashi");
    // The bot's first page, before anything is played.
    setChat("x", "Copy this: Naruto_Start_Handler"); out.length = 0;
    await front({ type: "nlw:get", chatId: "c" }, "u");
    expect(state().view.state.active).toBe(true);
  });
  test("a reroll forgets the reply it replaces", async () => {
    setChat(START, reply(), "go", reply({}, ["K-09 Sora: UNAWARE → WITNESSED (the seal)"]));
    const seen = async (x = {}) => { const r = await interceptor(history(), ctx(x)); return r.messages[r.breakdown[0].messageIndex].content; };
    expect(await seen()).toContain("K-09");
    expect(await seen({ excludeMessageId: "m3" })).not.toContain("K-09");
  });
  test("a reply without a header gets the last one back", async () => {
    setChat(START, reply(), "go", "Just prose.", "and?");
    const r = await interceptor(history(), ctx());
    expect(r.messages[r.breakdown[0].messageIndex].content).toContain("### WORLD STATE ###");
  });
  test("hand edits apply, tell the AI, undo, and yield to the next header", async () => {
    setChat(START, reply());
    await front({ type: "nlw:edit", chatId: "c", lines: ["HP 40/100", "STAT Nin 3"] }, "u");
    expect(state().view.state.header.hp.now).toBe(40);
    expect(state().view.state.header.raw).toContain("HP 40/100");
    expect(state().view.state.header.raw).toContain("Nin 3 · Tai 2.5");
    expect(state().view.state.header.raw).toContain("(18/40)");
    const r = await interceptor(history(), ctx());
    expect(r.messages[r.breakdown[0].messageIndex].content).toContain("use HP 40/100, Nin 3");
    await front({ type: "nlw:undo", chatId: "c", id: state().edits[0].id }, "u");
    expect(state().view.state.header.hp.now).toBe(100);
    await front({ type: "nlw:edit", chatId: "c", lines: ["gibberish"] }, "u");
    expect(out.at(-1).type).toBe("nlw:error");
  });
  test("HP edits stay with the version of the reply they were made on", async () => {
    setChat(START, reply());
    const swipe = (id: number, dates: number[], hp: string) => Object.assign(chat[1]!, { swipe_id: id, swipe_dates: dates, content: reply({ hp }) });
    const seen = async () => { await front({ type: "nlw:get", chatId: "c" }, "u"); return state().view.state.header.hp.now; };
    swipe(0, [100], "90/100");
    await front({ type: "nlw:edit", chatId: "c", lines: ["HP 9999/9999", "JUTSU Chidori | Stored"] }, "u");
    expect(await seen()).toBe(9999);
    swipe(1, [100, 200], "80/100");
    expect(await seen()).toBe(80);
    expect(state().unused).toHaveLength(1);
    expect(state().view.jutsu.some((j: any) => j.name === "Chidori")).toBe(true);
    const r = await interceptor(history(), ctx());
    expect(r.messages[r.breakdown[0].messageIndex].content).not.toContain("9999");
    swipe(0, [100, 200], "90/100");
    expect(await seen()).toBe(9999);
    // Deleting another version moves positions, not dates.
    swipe(0, [200], "80/100");
    expect(await seen()).toBe(80);
    // Imported versions can all share one date.
    swipe(0, [5, 5], "60/100");
    await front({ type: "nlw:edit", chatId: "c", lines: ["HP 8888/8888"] }, "u");
    swipe(1, [5, 5], "50/100");
    expect(await seen()).toBe(50);
    chat.push({ id: "m2", index_in_chat: 2, content: "go", is_user: true }, { id: "m3", index_in_chat: 3, content: reply({ hp: "70/100" }), is_user: false });
    expect(await seen()).toBe(70);
  });
  test("settings survive in storage", async () => {
    setChat(START, reply({ time: "09:00 Morning" }));
    await front({ type: "nlw:settings", chatId: "c", patch: { inject: false, autosave: false } }, "u");
    expect(state().settings).toMatchObject({ inject: false, autosave: false });
    expect(Array.isArray(await interceptor(history(), ctx()))).toBe(true);
  });
  test("save, open, import and delete", async () => {
    setChat(START, reply());
    await front({ type: "nlw:save", chatId: "c", label: "Before the bridge" }, "u");
    const s = state().saves[0];
    expect(s).toMatchObject({ label: "Before the bridge", day: 3, auto: false, name: "Sora Takahashi" });
    await front({ type: "nlw:save.open", id: s.id, use: "resume" }, "u");
    const { text } = out.at(-1);
    expect(text).toStartWith("Naruto_Start_Continuer\nResume\n\n===NARUTO_CAMPAIGN_SAVE===");
    await front({ type: "nlw:save.import", chatId: "c", text }, "u");
    expect(state().saves).toHaveLength(2);
    await front({ type: "nlw:save.delete", chatId: "c", id: s.id }, "u");
    expect(state().saves).toHaveLength(1);
    expect([...storage.keys()].filter((k) => k.startsWith("saves/id"))).toHaveLength(1);
  });
  test("refreshes of an unchanged chat reuse the last reading, and any change is still seen", async () => {
    setChat(START, reply({ hp: "90/100" }));
    const hp = async () => { await front({ type: "nlw:get", chatId: "c" }, "u"); return state().view.state.header.hp.now; };
    expect([await hp(), await hp()]).toEqual([90, 90]);
    chat[1]!.content = reply({ hp: "80/100" });
    expect(await hp()).toBe(80);
    await front({ type: "nlw:edit", chatId: "c", lines: ["HP 7/100"] }, "u");
    expect([await hp(), await hp()]).toEqual([7, 7]);
    await front({ type: "nlw:undo", chatId: "c", id: state().edits[0].id }, "u");
    expect(await hp()).toBe(80);
  });
  test("another account's chat can't be read, copied or edited", async () => {
    setChat(START, reply());
    for (const m of [{ type: "nlw:get" }, { type: "nlw:save", label: "x" }, { type: "nlw:edit", lines: ["HP 1/100"] }, { type: "nlw:undo", id: "x" }, { type: "nlw:look", key: "beast:9", look: { hide: "#112233" } }, { type: "nlw:craft", craft: { kind: "eyes", name: "Kagan" } }, { type: "nlw:settings", patch: { inject: false } }, { type: "nlw:save.import", text: "x" }]) {
      out.length = 0;
      await front({ ...m, chatId: "c" }, "intruder");
      expect(out).toEqual([{ type: "nlw:error", message: "That chat isn't in your account." }]);
    }
    events.get("GENERATION_ENDED")!({ chatId: "c" }, "intruder");
    await Bun.sleep(5);
    expect(storage.size).toBe(0);
  });
  test("only pictures from the portraits folder are sent", async () => {
    disk.set("portraits/Kakashi Hatake.png", new Uint8Array([1, 2, 3])).set("portraits/README.md", new Uint8Array([4])).set("saves/x.png", new Uint8Array([5])).set("portraits/Huge.png", new Uint8Array(12_000_001));
    await front({ type: "nlw:portraits" }, "u");
    expect(out.at(-1)).toEqual({ type: "nlw:portraits", files: ["portraits/Huge.png", "portraits/Kakashi Hatake.png"] });
    const got = async (path: any) => { await front({ type: "nlw:portrait", path }, "u"); return out.at(-1).data; };
    expect(await got("portraits/Kakashi Hatake.png")).toBe("data:image/png;base64,AQID");
    for (const p of ["portraits/README.md", "saves/x.png", "portraits/../saves/x.png", "portraits/Gone.png", "portraits/Huge.png", null]) expect([p, await got(p)]).toEqual([p, null]);
    disk.clear();
  });
  test("only listed saves can be opened or deleted", async () => {
    setChat(START, reply());
    await front({ type: "nlw:save", chatId: "c", label: "keep" }, "u");
    for (const id of ["index", "../settings", undefined]) {
      await front({ type: "nlw:save.delete", chatId: "c", id }, "u");
      expect(out.at(-1).type).toBe("nlw:error");
      await front({ type: "nlw:save.open", id, use: "copy" }, "u");
      expect(out.at(-1).type).toBe("nlw:error");
    }
    expect(storage.get("saves/index.json")).toHaveLength(1);
  });
  test("oversized edits and imports are refused", async () => {
    setChat(START, reply());
    for (const m of [{ type: "nlw:edit", lines: Array(51).fill("HP 1/100") }, { type: "nlw:edit", lines: [`JUTSU ${"x".repeat(1000)}`] }, { type: "nlw:save.import", text: "x".repeat(1_000_001) }]) {
      await front({ ...m, chatId: "c" }, "u");
      expect(out.at(-1).type).toBe("nlw:error");
    }
    expect(storage.size).toBe(0);
  });
  test("autosaves once per in-world day and keeps five", async () => {
    const end = async () => { events.get("GENERATION_ENDED")!({ chatId: "c" }, "u"); await Bun.sleep(5); };
    for (let day = 1; day <= 7; day++) { setChat(START, reply({ day })); await end(); await end(); }
    expect(storage.get("saves/index.json").map((s: any) => s.day)).toEqual([7, 6, 5, 4, 3]);
    expect([...storage.keys()].filter((k) => k.startsWith("saves/id"))).toHaveLength(5);
  });
  test("earlier replies can be viewed", async () => {
    setChat(START, reply({ hp: "90/100" }), "go", reply({ hp: "50/100" }));
    await front({ type: "nlw:get", chatId: "c", turn: 1 }, "u");
    expect(state()).toMatchObject({ turn: 1, totalTurns: 2 });
    expect(state().view.state.header.hp.now).toBe(90);
  });
});

describe("window", () => {
  test("mounts, shows every tab, edits, resumes a save and tears down", async () => {
    const win = new Window({ url: "http://localhost/", width: 1200, height: 900 });
    Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, FormData: win.FormData, requestAnimationFrame: (f: any) => setTimeout(f, 5) });
    const { setup } = await import("../src/frontend");
    const root = win.document.createElement("div") as any;
    win.document.body.append(root);
    let push: (m: unknown) => void = () => {};
    let draft = "";
    let tags = 0, subs = 0, destroyed = false;
    const sub = () => { subs++; return () => void subs--; };
    const flush = async (msg: any) => { out.length = 0; await front(msg, "u"); for (const m of [...out]) push(m); };
    let sent: any[] = [];
    const teardown = setup({
      ui: { createFloatWidget: () => ({ root, setVisible() {}, setSize() {}, moveTo() {}, getPosition: () => ({ x: 20, y: 80 }), onDragEnd: sub, destroy: () => { destroyed = true; root.remove(); } }) },
      messages: { registerTagInterceptor: () => { tags++; return () => void tags--; } },
      composer: { getState: () => ({ mounted: true, text: draft }), setText: (t: string) => (draft = t), focus() {} },
      getActiveChat: () => ({ chatId: "c" }), sendToBackend: (m: any) => sent.push(m),
      onBackendMessage: (h: any) => { push = h; return sub(); }, events: { on: sub },
    } as any);
    const pump = async () => { const q = sent; sent = []; for (const m of q) await flush(m); };
    const click = async (sel: string) => { root.querySelector(sel).dispatchEvent(new win.Event("click", { bubbles: true })); await pump(); };

    setChat(START, reply({ hp: "60/100", tags: "[injury: <b>cut</b> on left leg — Raw]" }, ["Jutsu: Rasengan Studying 1/3 (Jiraiya)"]));
    await pump();
    expect(root.textContent).toContain("A Raw wound stops HP");
    expect(root.innerHTML).toContain("&lt;b&gt;cut");
    await click('[data-tab="sheet"]');
    expect(root.textContent).toContain("Styles");
    expect(root.textContent).not.toContain("Stats 17/40");
    await click('[data-act="say"]');
    expect(draft).toBe("Switch to Dice Mode");
    draft = "";
    const plain = chat;
    setChat(START, reply(), "Switch to Dice Mode", reply({}, [], "[d20 13 + Tai 2.5 × 2 = 18 vs 15 — success]"));
    await flush({ type: "nlw:get", chatId: "c" });
    expect(root.textContent).toContain("Stats 17/40");
    expect(root.textContent).toContain("vs 15");
    chat = plain;
    await flush({ type: "nlw:get", chatId: "c" });
    await click('[data-tab="jutsu"]');
    expect(root.textContent).toContain("50% reaches the jutsu");
    expect(root.querySelector("[data-filter]")).toBeNull(); // three jutsu need no search
    await click('[data-sec="stored"]');
    expect(root.textContent).toContain("1/3 sessions");
    await click('[data-act="line"]');
    expect(root.textContent).toContain("2/3 sessions");
    await click('[data-tab="map"]');
    expect(root.querySelector(".p.here").getAttribute("data-place")).toBe("Konohagakure"); // always the world first
    await click(".nlw-atlas__near");
    expect(root.querySelector(".p.here").getAttribute("data-place")).toBe("Training Ground 3");
    const find = root.querySelector('[data-places]');
    find.value = 'waves';
    find.dispatchEvent(new win.Event('input', { bubbles: true }));
    await click('.nlw-atlas__found button');
    expect(root.querySelector('.nlw-atlas__about').textContent).toContain('small, humble island nation');
    expect(root.querySelector('.nlw-atlas__found').textContent).toBe('');
    await click('[data-act="map.go"][data-name="Great Naruto Bridge"]');
    expect(root.querySelector('.nlw-atlas__crumb').textContent).toContain('Unfinished bridge'); // the first story isn't over
    expect(root.querySelector('.nlw-atlas__view')).not.toBeNull();
    await click('[data-act="map.back"]');
    expect(root.querySelector('.nlw-atlas__view')).toBeNull();
    await click('[data-place="Sunagakure"]');
    expect(root.querySelector('.nlw-atlas__svg').getAttribute('data-shows')).toBe('suna');
    expect(root.querySelector(".nlw-atlas__about").textContent).toContain("about 3 days at shinobi pace");
    await click('[data-act="map.in"]');
    await click('[data-place="Suna Hospital"]');
    expect(root.querySelector('.nlw-atlas__view').getAttribute('alt')).toBe('A view of Suna Hospital');
    await click('[data-act="map.back"]');
    expect(root.querySelector('.nlw-atlas__svg').getAttribute('data-shows')).toBe('suna');
    await click('[data-act="map.back"]');
    expect(root.querySelector('.nlw-atlas__svg').getAttribute('data-shows')).toBe('world');
    await click('[data-place="Konohagakure"]');
    expect(root.querySelector('[data-place="Ichiraku Ramen"]')).not.toBeNull();
    const home = chat;
    setChat(START, reply().replace(/^◆.*$/m, "◆ Land of Waves"));
    await flush({ type: "nlw:get", chatId: "c" });
    expect(root.querySelector(".nlw-atlas__svg").getAttribute("data-shows")).toBe("world");
    expect(root.querySelector(".p.here").getAttribute("data-place")).toBe("Land of Waves");
    chat = home;
    await flush({ type: "nlw:get", chatId: "c" });
    await click('[data-tab="story"]');
    expect(root.textContent).toContain("Training Ground 3");
    expect(root.querySelector('[data-fold="ahead"]').textContent).toContain("Coming up");
    expect(root.querySelector('[data-fold="ahead"] [data-setting="spoilers"]').checked).toBe(false);
    await click('[data-sec="news"]');
    expect(root.querySelector(".nlw-day").textContent).toContain("Mizuki is locked up");
    await click('[data-sec="world"]');
    expect(root.querySelector(".nlw-seats").textContent).toContain("KonohagakureHiruzen SarutobiThird Hokage");
    await click('[data-tab="status"]');
    await click('[data-target="vitals"]');
    await click('[data-target="vitals"]');
    expect(root.querySelector("form")).toBeNull();
    await click('[data-target="vitals"]');
    root.querySelector('[name="hp"]').value = "33";
    root.querySelector("form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await pump();
    expect(root.querySelector("form")).toBeNull();
    expect(root.textContent).toContain("33/100");
    // A drained beast alone is reason enough to show what rest gives back.
    setChat(START, reply(), "go", reply({ hp: "100/100", ck: "120/120 · Tailed Beast 61000/90000" }).replace("Konoha orphan", "Nine-Tails jinchūriki"));
    await flush({ type: "nlw:get", chatId: "c" });
    expect(root.querySelector(".nlw-rest thead").textContent).toBe("HPChakraTailed Beast");
    expect(root.querySelector(".nlw-rest tbody tr").textContent).toContain("83,500 +22,500");
    setChat(START, reply(), "go", reply({ hp: "100/100", ck: "120/120 · Tailed Beast 90000/90000" }).replace("Konoha orphan", "Nine-Tails jinchūriki"));
    await flush({ type: "nlw:get", chatId: "c" });
    expect(root.querySelector(".nlw-rest") === null).toBe(true);
    // The fight guide follows the combat panel; its comparison does too, until the player picks something else.
    const fight = (doing: string, o = {}) => reply(o).replace("***\n", `***\n${COMBAT.replace("raising the Executioner's Blade", doing)}\n`);
    const helper = () => root.querySelector(".nlw-cl").textContent;
    setChat(START, fight("raising the Executioner's Blade"));
    await flush({ type: "nlw:get", chatId: "c" });
    expect(root.querySelector(".nlw-cl").hasAttribute("open")).toBe(true);
    expect(root.querySelector(".nlw-cl__m").hasAttribute("open")).toBe(false);
    expect(helper()).toContain("Pick the rank of the technique coming at you");
    expect(helper()).toContain("Zabuza wants the bridge builder, not you");
    await click('.nlw-tips [data-act="say"]');
    expect(draft).not.toBe("");
    draft = "";
    // What the character hasn't worked out isn't in the window at all, unless the player asks for it.
    const foe = () => root.querySelector(".nlw-foe").textContent;
    expect(foe()).toContain("One more exchange and you'll know how they fight.");
    expect(JSON.stringify(out.filter((m: any) => m.type === "nlw:state").at(-1))).not.toContain("Water Prison");
    const all = root.querySelector('[data-setting="sheets"]');
    all.checked = true;
    all.dispatchEvent(new win.Event("change", { bubbles: true }));
    await pump();
    expect(foe()).toContain("Water Prison");
    root.querySelector('[data-setting="sheets"]').checked = false;
    root.querySelector('[data-setting="sheets"]').dispatchEvent(new win.Event("change", { bubbles: true }));
    await pump();
    expect(foe()).not.toContain("Water Prison");
    setChat(START, fight("raising the Executioner's Blade"), "go", fight("forming Water Release: Water Dragon Bullet"));
    await flush({ type: "nlw:get", chatId: "c" });
    expect(root.querySelector(".nlw-ans").textContent).toContain("Meet Water Dragon Bullet");
    expect(helper()).toContain("Theirs carries on as C-rank: 15–30 HP if it lands");
    expect(helper()).toContain("+30 chakra: holds it off");
    expect(helper()).toContain("Don't meet it head-on: Shadow Clone, Substitution");
    await click('.nlw-btn--pour');
    expect(draft).toBe("I use the jutsu Wind Release: Gale Palm to meet Zabuza Momochi's Water Release: Water Dragon Bullet Technique, pouring in 30 extra chakra.");
    draft = "";
    await click('.nlw-cl [data-value="Lightning"]');
    expect(root.querySelector("[data-clash-name]").value).toBe("");
    await click('.nlw-cl [data-value="C"]');
    expect(root.querySelector(".nlw-cl__m section h4").textContent).toStartWith("Wins");
    await click('.nlw-cl__m section [data-act="say"]');
    expect(draft).toBe("I use the jutsu Wind Release: Gale Palm to meet Zabuza Momochi's technique.");
    draft = "";
    const rushed = root.querySelector('[data-clash="rushed"]');
    rushed.checked = true;
    rushed.dispatchEvent(new win.Event("change", { bubbles: true }));
    expect(helper()).toContain("likely to misfire");
    const type = (value: string) => { const el = root.querySelector("[data-clash-name]"); el.value = value; el.dispatchEvent(new win.Event("input", { bubbles: true })); };
    type("great fireball");
    await Bun.sleep(180);
    await pump();
    type("Fire Release: Great Fireball Technique");
    expect(root.querySelector('[data-field="nature"][aria-pressed="true"]').getAttribute("data-value")).toBe("Fire");
    expect(root.querySelector('[data-field="rank"][aria-pressed="true"]').getAttribute("data-value")).toBe("C");
    setChat(START, fight("raising the Executioner's Blade"), "go", fight("forming Water Release: Water Dragon Bullet"), "go", fight("forming Chidori", { modes: "Hand Seal Mode" }));
    await flush({ type: "nlw:get", chatId: "c" });
    expect(root.querySelector("[data-clash-name]").value).toBe("Chidori");
    await click('.nlw-cl__m section [data-act="say"]');
    expect(draft).toBe("I form Snake → Ram → Boar → Horse → Bird → Clap Hands Together and use the jutsu Wind Release: Gale Palm to meet Zabuza Momochi's Chidori.");
    draft = "";
    // The squad list writes lines too, and a picked person stays open.
    setChat(START, reply({}, ["R Sakura Haruno→Sora Takahashi: wary → trusts his judgement (the bridge)"]));
    await flush({ type: "nlw:get", chatId: "c" });
    await click('[data-tab="people"]');
    expect(root.querySelector(".nlw-hud .nlw-crest").getAttribute("title")).toBe("Konohagakure forehead protector");
    const cards = () => [...root.querySelectorAll('[data-act="who"]')].map((b: any) => [b.dataset.name, b.getAttribute("aria-expanded")]);
    const picked = () => root.querySelector(".nlw-ban")?.textContent ?? "";
    // Whoever has a bond with you starts open; one is open at a time, and a second tap closes it.
    expect(cards()).toEqual([["Kakashi Hatake", "false"], ["Sakura Haruno", "true"]]);
    await click('[data-name="Kakashi Hatake"]');
    expect(cards()).toEqual([["Kakashi Hatake", "true"], ["Sakura Haruno", "false"]]);
    expect(picked()).toContain("Nothing on the ledger between Sora and Kakashi yet.");
    await flush({ type: "nlw:get", chatId: "c" });
    expect(picked()).toContain("Kakashi Hatake");
    await click('[data-name="Kakashi Hatake"]');
    expect(root.querySelector(".nlw-ban")).toBeNull();
    await click('[data-name="Sakura Haruno"]');
    expect(root.querySelector(".nlw-ties .warm").textContent).toContain("Trusts his judgement");
    await click('.nlw-ban [data-act="say"]');
    expect(draft).toBe("I turn to Sakura Haruno.");
    draft = "";
    chat = home;
    await flush({ type: "nlw:get", chatId: "c" });
    await click('[data-tab="settings"]');
    root.querySelector('form[data-form="save"]').dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await pump();
    await click('[data-act="save.resume"]');
    expect(draft).toContain("HP 33/100");
    await click('[data-act="save.delete"]');
    expect(root.textContent).toContain("Delete for good?");
    await click('[data-act="save.delete"]');
    expect(root.textContent).toContain("No saves yet");
    expect(tags).toBe(1);
    teardown();
    expect({ tags, subs, destroyed }).toEqual({ tags: 0, subs: 0, destroyed: true });
  }, 20_000); // near Bun's 5 s default on a busy machine

  test("a picture in the portraits folder shows without a build, whether or not the host serves files", async () => {
    const win = new Window();
    Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage });
    disk.set("portraits/Kakashi Hatake.png", new Uint8Array([1, 2, 3])).set("portraits/Sakura Haruno.png", new Uint8Array([4]));
    setChat(START, reply().replace("Bond / Party: Team 7", "Bond / Party: Kakashi Hatake, Sakura Haruno"));
    const { setup } = await import("../src/frontend");
    const open = (assets?: unknown) => {
      const root = win.document.createElement("div") as any;
      win.document.body.append(root);
      let push: (m: unknown) => void = () => {}, sent: any[] = [];
      const off = () => () => {}, asked: string[] = [];
      const close = setup({
        ui: { createFloatWidget: () => ({ root, setVisible() {}, setSize() {}, moveTo() {}, getPosition: () => ({ x: 20, y: 80 }), onDragEnd: off, destroy: () => root.remove() }) }, assets,
        messages: { registerTagInterceptor: off }, getActiveChat: () => ({ chatId: "c" }), sendToBackend: (m: any) => sent.push(m), onBackendMessage: (h: any) => { push = h; return () => {}; }, events: { on: off },
      } as any);
      const settle = async () => { for (let i = 0; i < 4; i++) { const q = sent; sent = []; for (const m of q) { if (m.type === "nlw:portrait") asked.push(m.path); out.length = 0; await front(m, "u"); for (const r of [...out]) push(r); } await Bun.sleep(80); } };
      const faces = () => [...root.querySelectorAll(".nlw-who img")].map((x: any) => x.getAttribute("src"));
      return { root, settle, faces, asked, close };
    };
    const old = open();
    await old.settle();
    old.root.querySelector('[data-tab="people"]').click();
    await old.settle();
    expect(old.faces()).toEqual(["data:image/png;base64,AQID", "data:image/png;base64,BA=="]);
    old.close();

    const now = open({ url: (p: string) => `/ext/${p}` });
    await now.settle();
    expect([now.faces(), now.asked]).toEqual([["/ext/portraits/Kakashi Hatake.png", "/ext/portraits/Sakura Haruno.png"], []]);
    // One the host won't serve comes from the backend instead; the other stays as it is.
    now.root.querySelector(".nlw-who img").dispatchEvent(new win.Event("error"));
    await now.settle();
    await now.settle();
    expect([now.faces(), now.asked]).toEqual([["data:image/png;base64,AQID", "/ext/portraits/Sakura Haruno.png"], ["portraits/Kakashi Hatake.png"]]);
    now.close();
    disk.clear();
  });
  test("events are narrowed by kind and found by name, also in a folded arc", async () => {
    const win = new Window({ url: "http://localhost/", width: 1200, height: 900 });
    Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, FormData: win.FormData, requestAnimationFrame: (f: any) => setTimeout(f, 5) });
    const learned = ["Haku gathers herbs", "the bridge has a weak pile", "Inari lost his father", "Gato hires thugs", "Zabuza is alive"];
    setChat(START, ...learned.flatMap((what, i) => [...(i ? ["go"] : []), reply({ day: 3 + i * 3 }, [`K-0${i + 1} Sora: UNAWARE → TOLD (${what})`])]));
    const { setup } = await import("../src/frontend");
    const root = win.document.createElement("div") as any, off = () => () => {};
    win.document.body.append(root);
    let push: (m: unknown) => void = () => {}, sent: any[] = [];
    const close = setup({
      ui: { createFloatWidget: () => ({ root, setVisible() {}, setSize() {}, moveTo() {}, getPosition: () => ({ x: 20, y: 80 }), onDragEnd: off, destroy: () => root.remove() }) },
      messages: { registerTagInterceptor: off }, getActiveChat: () => ({ chatId: "c" }), sendToBackend: (m: any) => sent.push(m), onBackendMessage: (h: any) => { push = h; return () => {}; }, events: { on: off },
    } as any);
    for (const m of sent) { out.length = 0; await front(m, "u"); for (const r of [...out]) push(r); }
    const click = (sel: string) => root.querySelector(sel).click();
    const look = (q: string) => { const box = root.querySelector("[data-filter]"); box.value = q; box.dispatchEvent(new win.Event("input", { bubbles: true })); };
    const arc = () => root.querySelector(".nlw-arc"), shown = () => [...root.querySelectorAll(".nlw-item:not([hidden])")].map((x: any) => x.textContent).join(" | ");
    click('[data-tab="story"]');
    click('[data-sec="news"]');
    expect([arc().open, arc().textContent.includes("Haku gathers herbs")]).toEqual([false, true]);
    look("haku");
    expect([arc().open, shown().includes("Haku gathers herbs"), shown().includes("Zabuza")]).toEqual([true, true, false]);
    arc().dispatchEvent(new win.Event("toggle")); // a browser reports this fold as it does the player's own
    look("");
    expect(arc().open).toBe(false);
    look("nobody at all");
    expect([root.querySelector("[data-none]").hidden, shown()]).toEqual([false, ""]);
    look("");
    expect([arc().open, root.querySelector("[data-none]").hidden, shown().includes("Zabuza is alive")]).toEqual([false, true, true]);
    click('[data-act="heard"][data-id="talk"]');
    expect([root.querySelector('[data-act="heard"][aria-pressed="true"]').dataset.id, shown().includes("Zabuza"), shown().includes("Mizuki")]).toEqual(["talk", false, true]);
    click('[data-act="heard"][data-id=""]');
    expect(shown()).toContain("Zabuza is alive");
    arc().open = true;
    arc().dispatchEvent(new win.Event("toggle"));
    click('[data-act="heard"][data-id="word"]');
    expect(arc().open).toBe(true); // one the player opened stays so
    close();
  });
  test("is there in the Naruto bot's chats only", async () => {
    const win = new Window({ url: "http://localhost/", width: 1200, height: 900 });
    Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, FormData: win.FormData, requestAnimationFrame: (f: any) => setTimeout(f, 5) });
    const { setup } = await import("../src/frontend");
    const root = win.document.createElement("div") as any, off = () => () => {}, on = new Map<string, () => void>(), asked: string[] = [];
    win.document.body.append(root);
    let push: (m: unknown) => void = () => {}, open: string | null = null, seen = true, sent: any[] = [];
    const teardown = setup({
      ui: { createFloatWidget: () => ({ root, setVisible: (v: boolean) => (seen = v), setSize() {}, moveTo() {}, getPosition: () => ({ x: 20, y: 80 }), onDragEnd: off, destroy: () => root.remove() }) },
      messages: { registerTagInterceptor: off }, getActiveChat: () => ({ chatId: open }), sendToBackend: (m: any) => { sent.push(m); asked.push(m.type); },
      onBackendMessage: (h: any) => { push = h; return () => {}; }, events: { on: (e: string, h: () => void) => { on.set(e, h); return () => {}; } },
    } as any);
    const pump = async () => { const q = sent; sent = []; for (const m of q) { out.length = 0; await front(m, "u"); for (const x of [...out]) push(x); } };
    const go = async (id: string | null, ...t: string[]) => { open = id; setChat(...t); on.get("CHAT_SWITCHED")!(); await pump(); return seen; };
    await pump();
    expect(seen).toBe(false); // no chat is open
    expect(await go("c", "Start", other("LW_CURRENT: BC-ARC-01"))).toBe(false);
    expect(asked).not.toContain("nlw:portraits");
    await go(null);
    expect(await go("c", START, reply())).toBe(true);
    expect(root.textContent).toContain("Sora Takahashi");
    await pump();
    expect(asked).toContain("nlw:portraits");
    expect(await go(null)).toBe(false);
    // A chat becomes the bot's with the first message that says so, without being opened again.
    expect(await go("c", "hi", "hello")).toBe(false);
    setChat("hi", "hello", START, reply());
    on.get("GENERATION_ENDED")!();
    await Bun.sleep(200);
    await pump();
    expect(seen).toBe(true);
    // And it goes when those messages do.
    setChat("hi", "hello");
    push({ type: "nlw:changed", chatId: "c" });
    await Bun.sleep(200);
    await pump();
    expect(seen).toBe(false);
    teardown();
  });
  test("goes by the card's name too, which needs no permission and is only ever one more sign", async () => {
    const win = new Window({ url: "http://localhost/", width: 1200, height: 900 });
    Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, FormData: win.FormData, requestAnimationFrame: (f: any) => setTimeout(f, 5) });
    const { setup } = await import("../src/frontend");
    const root = win.document.createElement("div") as any, off = () => () => {}, on = new Map<string, () => void>();
    const cards: Record<string, string> = { n: "Naruto RPG — The Living World V0.7.0 (Lumiverse)", mine: "My ninja game", b: "Black Clover RPG - The Living World", k: "Naruto Uzumaki" };
    win.document.body.append(root);
    let push: (m: unknown) => void = () => {}, open: any = { chatId: null, characterId: null }, seen = true, sent: any[] = [], slow = 0;
    const teardown = setup({
      ui: { createFloatWidget: () => ({ root, setVisible: (v: boolean) => (seen = v), setSize() {}, moveTo() {}, getPosition: () => ({ x: 20, y: 80 }), onDragEnd: off, destroy: () => root.remove() }) },
      characters: { get: async (id: string) => { await Bun.sleep(slow); if (!cards[id]) throw new Error("gone"); return { id, name: cards[id] }; } },
      messages: { registerTagInterceptor: off }, getActiveChat: () => open, sendToBackend: (m: any) => sent.push(m),
      onBackendMessage: (h: any) => { push = h; return () => {}; }, events: { on: (e: string, h: () => void) => { on.set(e, h); return () => {}; } },
    } as any);
    const pump = async () => { const q = sent; sent = []; for (const m of q) { out.length = 0; await front(m, "u"); for (const x of [...out]) push(x); } };
    const settle = async () => { for (let i = 0; i < 4; i++) { await pump(); await Bun.sleep(slow + 2); } };
    const go = async (characterId: string, ...t: string[]) => { open = { chatId: null, characterId: null }; on.get("CHAT_SWITCHED")!(); owner = "u"; open = { chatId: "c", characterId }; setChat(...t); on.get("CHAT_SWITCHED")!(); await settle(); return seen; };
    // Other bots first: once the window has named a chat, the backend remembers it, and this fake host has only one.
    expect(await go("b", "x", ".")).toBe(false);
    expect(await go("k", "x", ".")).toBe(false); // a card of the person, not this bot
    expect(await go("gone", "x", ".")).toBe(false);
    expect(await go("mine", START, reply())).toBe(true); // renamed: the text still tells
    for (slow of [0, 20]) expect([slow, await go("n", "x", ".")]).toEqual([slow, true]); // the blank page, whichever answer comes first
    const bad = reply().replace("LW_CURRENT: NS-ARC-01", "LW_CURRENT: ARC 1");
    setChat("x", bad, "go");
    expect((await interceptor(history(), ctx())).breakdown).toHaveLength(1);
    teardown();
  });
  test("the registration card shows the picture of the persona in use", async () => {
    const win = new Window({ url: "http://localhost/", width: 1200, height: 900 });
    Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, FormData: win.FormData, requestAnimationFrame: (f: any) => setTimeout(f, 5) });
    setChat(START, reply());
    const { setup } = await import("../src/frontend");
    const root = win.document.createElement("div") as any;
    win.document.body.append(root);
    let push: (m: unknown) => void = () => {}, sent: any[] = [];
    const off = () => () => {};
    const close = setup({
      ui: { createFloatWidget: () => ({ root, setVisible() {}, setSize() {}, moveTo() {}, getPosition: () => ({ x: 20, y: 80 }), onDragEnd: off, destroy: () => root.remove() }) },
      messages: { registerTagInterceptor: off }, getActiveChat: () => ({ chatId: "c" }), sendToBackend: (m: any) => sent.push(m), onBackendMessage: (h: any) => { push = h; return () => {}; }, events: { on: off },
    } as any);
    const pump = async () => { const q = sent; sent = []; for (const m of q) { out.length = 0; await front(m, "u"); for (const r of [...out]) push(r); } };
    /** Something changes in Lumiverse itself, and the window hears of it. */
    const tell = (run: () => unknown) => { out.length = 0; run(); const heard = [...out]; for (const r of heard) push(r); return heard; };
    const card = () => root.querySelector(".nlw-regcard .nlw-face img")?.getAttribute("src") ?? (root.querySelector(".nlw-regcard .nlw-face svg") ? "shadow" : "nothing");
    /** Waits for the card to show this, or gives back what it shows instead. */
    const shows = async (want: string) => { for (let i = 0; i < 100 && card() !== want; i++) { await pump(); await Bun.sleep(10); } return card(); };
    const any = [{ type: "nlw:changed", chatId: null }];
    images.set("a", "image/webp").set("b", "image/png").set("film", "video/mp4");
    personas.set("u", { name: "Sora", image_id: null });
    await pump();
    root.querySelector('[data-tab="sheet"]').click();
    expect(card()).toBe("shadow"); // a persona without a picture

    personas.set("u", { name: "Sora", image_id: "a" });
    expect(tell(() => events.get("PERSONA_CHANGED")!({ id: "p" }, "u"))).toEqual(any);
    expect(await shows("/api/v1/images/a?size=lg")).toBe("/api/v1/images/a?size=lg");
    // Their own picture comes before one in the folder, which still stands in for it.
    disk.set("portraits/Sora Takahashi.png", new Uint8Array([1, 2, 3]));
    push({ type: "nlw:portraits", files: [...disk.keys()] });
    await Bun.sleep(80);
    expect(card()).toBe("/api/v1/images/a?size=lg");
    root.querySelector(".nlw-regcard img").dispatchEvent(new win.Event("error"));
    expect(await shows("data:image/png;base64,AQID")).toBe("data:image/png;base64,AQID");

    // Switching personas, told either way; other settings are nobody's business here.
    personas.set("u", { name: "Kaede", image_id: "b" });
    expect(tell(() => events.get("SETTINGS_UPDATED")!({ key: "theme", value: 1 }, "u"))).toEqual([]);
    expect(tell(() => events.get("SETTINGS_UPDATED")!({ key: "activePersonaId", value: "p2" }, "u"))).toEqual(any);
    expect(await shows("/api/v1/images/b?size=lg")).toBe("/api/v1/images/b?size=lg");
    personas.set("u", { name: "Reel", image_id: "film" });
    expect(tell(() => events.get("SETTINGS_UPDATED")!({ keys: ["theme", "activePersonaId"] }, "u"))).toEqual(any);
    expect(await shows("data:image/png;base64,AQID")).toBe("data:image/png;base64,AQID"); // a video is no portrait

    // Without the permission everything else goes on, and Settings says what is missing.
    personas.set("u", { name: "Kaede", image_id: "b" });
    tell(() => events.get("PERSONA_CHANGED")!({ id: "p2" }, "u"));
    expect(await shows("/api/v1/images/b?size=lg")).toBe("/api/v1/images/b?size=lg");
    granted.delete("images");
    expect(tell(() => changed({ permission: "images", granted: false }))).toEqual(any);
    expect(await shows("data:image/png;base64,AQID")).toBe("data:image/png;base64,AQID");
    root.querySelector('[data-tab="settings"]').click();
    root.querySelector('[data-sec="options"]').click();
    expect(root.querySelector("[data-persona]").textContent).toContain("personas and images permissions");
    granted.add("images");
    tell(() => changed({ permission: "images", granted: true }));
    root.querySelector('[data-tab="sheet"]').click();
    expect(await shows("/api/v1/images/b?size=lg")).toBe("/api/v1/images/b?size=lg");
    root.querySelector('[data-tab="settings"]').click();
    expect(root.querySelector("[data-persona]")).toBeNull();
    close();
    disk.clear();
    personas.clear();
  });
});

describe("smart pages", () => {
  const page = (id: string, comment: string, key: string, content = comment, o = {}) => ({ id, comment, content, key: [key], keysecondary: [], disabled: false, constant: false, selective: false, selective_logic: 2, use_regex: true, case_sensitive: false, use_probability: false, probability: 100, cooldown: 0, delay_until_recursion: false, scan_depth: 4, ...o });
  const KAKASHI = "- **Part I:** Leads Team 7.\n- **Fourth Shinobi World War:** Leads the Third Division.";
  const entries = [page("k", "[DOSSIER S] Kakashi Hatake", "Kakashi Hatake", `## Arc Evolution\n${KAKASHI}`), page("z", "[DOSSIER A] Zabuza Momochi", "Zabuza"), page("a", "[ARC 1] Land of Waves", "LW_CURRENT[^\\n]*NS-ARC-01\\b", "the arc", { scan_depth: 2 })];
  const ask = (x = {}) => lore!({ chatId: "c", userId: "u", entries, messages: chat.map((m) => ({ content: m.content, is_user: m.is_user })), activationSettings: { globalScanDepth: 12 }, ...x });
  const pages = async () => { await front({ type: "nlw:get", chatId: "c" }, "u"); return state().pages; };
  const panel = () => { const html = render(state(), { tab: "settings", sec: { settings: "features" }, open: {}, editing: null, undo: null, notice: "" } as any); return html.match(/<p[^>]*data-pages>([^<]*)/)?.[1]; };
  const note = async () => { const r = await interceptor(history(), ctx()); return r.messages[r.breakdown[0].messageIndex].content as string; };

  test("hands the host the choice, and tells the window how much it saved", async () => {
    setChat("hello", reply().replace("Kakashi Hatake, Sakura", "Zabuza Momochi, Sakura"), "go", reply(), "ok");
    expect(await pages()).toEqual({ ready: "yes", last: null });
    expect(panel()).toBe("Ready. It starts with the next reply.");
    const r = await ask();
    expect(r).toEqual({ disabled: ["z"], forced: [], mutated: [{ id: "k", content: expect.stringContaining("Leads Team 7.") }] });
    expect(r.mutated[0].content).not.toContain("Third Division");
    const spared = (await pages()).last.spared;
    expect(spared).toBeGreaterThan(0);
    // Somebody else looking the pages up isn't a reply.
    setChat("hello", reply(), "go");
    await ask({ purpose: "query" });
    expect((await pages()).last.spared).toBe(spared);
    expect(JSON.stringify(state().pages)).not.toMatch(/Zabuza|Third Division/);
  });
  test("a broken header: the arc's page is back, and the AI hears the right token", async () => {
    setChat("hello", reply().replace("NS-ARC-01", "NS-ARC-1"), "go");
    expect((await ask()).forced).toEqual(["a"]);
    expect(await pages()).toMatchObject({ last: { back: 1 } });
    expect(panel()).toContain("1 page brought back after a broken header");
    expect(await note()).toContain("print exactly: LW_CURRENT: NS-ARC-01");
    setChat("hello", reply(), "go");
    expect(await note()).not.toContain("print exactly");
  });
  test("off, it leaves the lorebook and the note alone", async () => {
    setChat("hello", reply().replace("NS-ARC-01", "NS-ARC-1"), "go");
    await front({ type: "nlw:settings", chatId: "c", patch: { pages: false } }, "u");
    expect(await ask()).toBeUndefined();
    expect(await note()).not.toContain("print exactly");
    expect([state().pages, panel()]).toEqual([null, undefined]);
  });
  test("other chats keep their lore, and pages that need no change are left to the host", async () => {
    setChat("hi", "Kakashi Hatake waves.", "hello");
    expect(await ask()).toBeUndefined();
    // Another bot with the same header, and pages named the same way.
    setChat("Start", other("LW_CURRENT: BC-ARC-01").replace("Kakashi Hatake, Sakura", "Zabuza, Sakura"), "go", other("LW_CURRENT: BC-ARC-01"), "ok");
    expect(await ask()).toBeUndefined();
    // The sign may stand further up than what the host hands over here.
    const bad = reply().replace("LW_CURRENT: NS-ARC-01", "LW_CURRENT: ARC 1");
    setChat(START, bad, "go");
    expect((await ask({ messages: [{ content: bad, is_user: false }, { content: "go", is_user: true }] })).forced).toEqual(["a"]);
  });
  test("without the permission the window says so, and granting it is enough", async () => {
    setChat("hello", reply(), "go");
    const old = lore;
    lore = null;
    granted.delete("generation");
    changed({ permission: "generation", granted: false });
    expect([(await pages()).ready, lore]).toEqual(["permission", null]);
    expect(panel()).toContain("needs the generation permission");
    expect(panel()).toStartWith("Smart pages isn't working yet");
    granted.add("generation");
    changed({ permission: "generation", granted: true });
    expect([(await pages()).ready, typeof lore]).toEqual(["yes", "function"]);
    expect(old).not.toBeNull();
    // An older Lumiverse has no such hook.
    const { registerWorldInfoInterceptor } = (globalThis as any).spindle;
    delete (globalThis as any).spindle.registerWorldInfoInterceptor;
    expect((await pages()).ready).toBe("update");
    expect(panel()).toContain("needs a newer Lumiverse");
    (globalThis as any).spindle.registerWorldInfoInterceptor = registerWorldInfoInterceptor;
  });
});

describe("feature switches", () => {
  /** A missing-nin's day with something to show in every part of the window. */
  const day = (day: number, hp: string, tags: string, ledger: string[]) => reply({ day, hp, sig: "Summoning (C · 17 · Usable) · Substitution (E · 4)", tags }, ledger)
    .replace("Training Grounds → Training Ground 3", "Hokage Tower").replace("Konoha Genin, Team 7 reserve", "Missing-nin of Konohagakure").replace("Konoha orphan", "Nine-Tails jinchūriki")
    .replace("Bond / Party: Team 7", "Bond / Party: Kakashi Hatake").replace("Branch: canon baseline", "Branch: Mist Renegades Spared / Defected #9101104 — active; divergent — Haku lives — Ripples: RP-03 wave, Mist hunters ask in Waves for a masked boy, Day 41")
    .replace("LW_CURRENT", "Quests: Escort the Salt Merchant (C-rank mission) #8000004; The bell test | #7101104 (OPEN)\nLW_CURRENT").replace("***\n", `***\n${COMBAT}\n`);
  const open = async () => {
    setChat(START, day(30, "90/100", "[fatigue]", ["Contract: Toads Unknown → Tolerated (signed the scroll in blood)"]), "go", day(31, "60/100", "[fatigue] · [injury: cut on left leg — Raw]", ["R Kakashi→Sora: wary → trusts them (the bell test, Day 3)", "#7101104: ADVANCED (The Eraser: it lands)"]), "go");
  };
  const set = async (patch: Partial<Record<string, unknown>>) => { await front({ type: "nlw:settings", chatId: "c", patch }, "u"); return state() as StateMsg; };
  const note = async () => { const r = await interceptor(history(), ctx()); return r.messages[r.breakdown[0].messageIndex].content as string; };
  const UI = { tab: "status", sec: {}, from: null, filter: "", sort: "Rank", ready: false, open: {}, size: "medium", part: null, person: null, poster: null, village: "", undo: null, editing: null, clash: null, notice: "", confirming: null, map: { layer: "world", view: null, pick: null }, heard: "" } as Ui;
  /** Every page a player could turn to. */
  const pages = (m: StateMsg) => tabsOn(m.settings).flatMap((tab) => [...sectionsOf(tab, m).map((x) => ({ sec: { [tab]: x.id } })), { person: "Kakashi Hatake" }, { map: { layer: "konoha", view: null, pick: "Hokage Tower" } }].map((x) => {
    const ui = { ...UI, tab, ...x } as Ui; return { ...ui, ...leaveOff(ui, m.settings) };
  }));
  const all = (m: StateMsg) => [renderHud(m), renderTabs(UI, m, tabsOn(m.settings)), ...pages(m).flatMap((ui) => [renderSections(ui, m), render(m, ui)])].join("\n");
  const SIGN: Record<Feature, string | RegExp> = {
    people: "has met or could have heard of", fate: "nlw-fate", bingo: 'class="nlw-bb"', map: 'data-tab="map"', ages: "Unfinished bridge", rooms: 'data-act="map.inside"', guide: 'data-fold="clash"', changes: "nlw-changes", recovery: "nlw-rest", cast: 'data-act="who"',
    seals: "nlw-moods", road: "Because of what you changed", scenes: /nlw-beats|data-act="doors"/, ahead: "<small>The original story</small>", news: 'data-act="heard"', missions: 'data-fold="rec:mission"', pages: "data-pages",
  };
  /** What each asks of the AI, or tells it. */
  const ASKS: Partial<Record<Feature, string[]>> = { people: ["WHERE PEOPLE ARE HEADED"], fate: ["WHERE PEOPLE ARE HEADED"], bingo: ["BINGO BOOK:"], rooms: ["ROOMS HERE"], map: ["ROOMS HERE"], road: ["RIPPLES (what play"], missions: ["MISSION DETAILS MISSING"], scenes: ["MANGA SCENES"] };
  const seen = (html: string) => FEATURES.map((f) => f.id).filter((id) => html.search(SIGN[id]) >= 0);

  test("everything is on until the player says otherwise, whatever an older version stored", async () => {
    expect(Object.keys(DEFAULT_SETTINGS)).toHaveLength(6 + FEATURES.length); // no switch shares a name with another setting
    await open();
    storage.set("settings.json", { inject: true, world: false, junk: 1, own: false, power: false, maker: false, contracts: false });
    expect((await set({})).settings).toEqual({ ...DEFAULT_SETTINGS, world: false });
    expect(seen(all(state()))).toEqual(FEATURES.map((f) => f.id));
    expect((await set({ bingo: 0, constructor: 1 })).settings).toEqual({ ...DEFAULT_SETTINGS, world: false, bingo: false });
  });
  test("each switch takes away its own part and nothing else, in the window and in the AI's note", async () => {
    await open();
    await set({});
    const full = await note();
    for (const words of Object.values(ASKS).flat()) expect(full).toContain(words);
    for (const { id } of FEATURES) {
      const m = await set({ ...ALL_ON, [id]: false }), html = all(m), left = FEATURES.map((f) => f.id).filter((x) => isOn(m.settings, x));
      expect([id, seen(html)]).toEqual([id, left]);
      expect(html).not.toMatch(/undefined|\bNaN\b|>false</);
      const now = await note(), gone = ASKS[id] ?? [];
      if (!gone.length) expect([id, now === full]).toEqual([id, true]);
      for (const words of Object.values(ASKS).flat()) expect([id, words, now.includes(words)]).toEqual([id, words, !gone.includes(words)]);
      // What is left was there before, word for word.
      expect([id, now.split("\n").filter((l) => l && !full.includes(l))]).toEqual([id, []]);
    }
  });
  test("nothing left on the page leads to a part that is off", async () => {
    await open();
    const m = await set({ ...ALL_ON, people: false, map: false }), html = all(m);
    expect(tabsOn(m.settings)).toEqual(["status", "sheet", "jutsu", "people", "story", "settings"]);
    expect(html).not.toMatch(/data-act="page"|data-act="map|data-tab="map"|data-sec="people"/);
    expect(html).toContain('class="nlw-bb"'); // the Bingo Book is still there
    expect(tabsOn((await set({ bingo: false, cast: false })).settings)).not.toContain("people");
    expect(leaveOff({ ...UI, tab: "map", person: "Kakashi Hatake" }, state().settings)).toEqual({ tab: "status", person: null });
    // The map goes back to one that never changes, and pages of places have no doors.
    const still = await set({ ...ALL_ON, ages: false, rooms: false });
    expect(still.atlas.places).toEqual({});
    expect(all(still)).toContain("A view of Hokage Tower");
  });
  test("with everything off the window still works, and nothing kept is lost", async () => {
    await open();
    const before = structuredClone([...storage].filter(([k]) => k !== "settings.json")), off = Object.fromEntries(FEATURES.map((f) => [f.id, false]));
    const m = await set(off), html = all(m);
    expect(seen(html)).toEqual([]);
    for (const words of ["Conditions", "Combat", "Kakashi Hatake", "Learned", "Styles", "Ledger", "Gear", `${FEATURES.length} off`]) expect(html).toContain(words);
    expect([...storage].filter(([k]) => k !== "settings.json")).toEqual(before);
    const back = await set(ALL_ON);
    expect(seen(all(back))).toHaveLength(FEATURES.length);
  });
  test("a seal is broken for good, and one at a time", async () => {
    await open();
    const m = await set({}), name = "Kakashi Hatake", mine = (x: StateMsg) => x.fates[name]!.slips.map((s) => s.shut);
    expect(mine(m).length).toBeGreaterThan(1);
    expect(mine(m)).not.toContain(false);
    const n = m.fates[name]!.slips.findIndex((x) => x.course !== "off");
    await front({ type: "nlw:seal", chatId: "c", name, slip: n }, "u");
    const want = mine(m).map((_, i) => i !== n);
    expect(mine(state())).toEqual(want);
    expect(state().fates[name].slips[n]).toMatchObject({ shut: false, title: expect.any(String) });
    // It stays open whatever else happens, and a wrong number opens nothing.
    for (const slip of [n, 99, -1, "x", null]) await front({ type: "nlw:seal", chatId: "c", name, slip }, "u");
    expect(storage.get("seals/c.json")).toHaveLength(1);
    expect(mine(await set({ sheets: true }))).toEqual(want);
    expect(mine(await set({ spoilers: true }))).not.toContain(true);
    expect(mine(await set({ spoilers: false, sheets: false }))).toEqual(want);
    expect((await set({ fate: false })).fates).toEqual({});
    await set({ fate: true });
    storage.delete("seals/c.json");
  });
  test("story quests and learned facts move to the ledger lists when Events is off", async () => {
    setChat(START, reply({ day: 5 }, ["K-01 Sora: UNAWARE → TOLD (Iruka said who the masked boy is)"]).replace("LW_CURRENT", "Quests: Kakashi's Survival Bell Test #7101104 — active\nLW_CURRENT"), "go");
    const world = (m: StateMsg) => ["missions", "news", "ledger"].map((story) => render(m, { ...UI, tab: "story", sec: { story } })).join(""), kept = (m: StateMsg) => ["knowledge", "mission"].map((k) => world(m).includes(`data-fold="rec:${k}"`));
    expect([kept(await set({})), kept(await set({ news: false }))]).toEqual([[false, false], [true, true]]);
    expect(world(state())).toContain("Survival Bell Test");
  });
  /** The real window on the pretend host. */
  const windows = async () => {
    const win = new Window({ url: "http://localhost/", width: 1200, height: 900 });
    Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, FormData: win.FormData, requestAnimationFrame: (f: any) => setTimeout(f, 5) });
    const { setup } = await import("../src/frontend");
    const mount = () => {
      const root = win.document.createElement("div") as any, off = () => () => {};
      win.document.body.append(root);
      let push: (m: unknown) => void = () => {}, sent: any[] = [];
      const close = setup({
        ui: { createFloatWidget: () => ({ root, setVisible() {}, setSize() {}, moveTo() {}, getPosition: () => ({ x: 20, y: 80 }), onDragEnd: off, destroy: () => root.remove() }) },
        messages: { registerTagInterceptor: off }, getActiveChat: () => ({ chatId: "c" }), sendToBackend: (m: any) => sent.push(m), onBackendMessage: (h: any) => { push = h; return () => {}; }, events: { on: off },
      } as any);
      const pump = async () => { const q = sent; sent = []; for (const m of q) { out.length = 0; await front(m, "u"); for (const r of [...out]) push(r); } };
      const tabs = () => [...root.querySelectorAll(".nlw-tabs [role=tab]")].map((x: any) => x.dataset.tab);
      const at = () => [root.querySelector(".nlw-tabs [aria-selected=true]").dataset.tab, root.querySelector(".nlw-secs [aria-selected=true]")?.dataset.sec ?? ""].join("/");
      const click = async (sel: string) => { root.querySelector(sel).dispatchEvent(new win.Event("click", { bubbles: true })); await pump(); };
      const flip = async (id: string) => { const box = root.querySelector(`[data-setting="${id}"]`); box.focus(); box.checked = !box.checked; box.dispatchEvent(new win.Event("change", { bubbles: true })); await pump(); };
      /** The chat moved on. */
      const turn = async (...t: string[]) => { setChat(...t); out.length = 0; await front({ type: "nlw:get", chatId: "c" }, "u"); for (const r of [...out]) push(r); };
      const key = (sel: string, k: string) => root.querySelector(sel).dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true }));
      return { root, pump, tabs, at, click, flip, turn, key, close, push: (m: unknown) => push(m) };
    };
    return { win, mount };
  };
  test("the switches work in the window", async () => {
    await open();
    const { win, mount } = await windows();
    const w = mount();
    await w.pump();
    // Breaking a seal opens that slip and puts the keyboard on it.
    await w.click('[data-tab="people"]');
    await w.click('[data-sec="people"]');
    await w.click('[data-act="page"][data-name="Kakashi Hatake"]');
    const seals = () => w.root.querySelectorAll('[data-act="seal"]').length, before = seals();
    await w.click(".nlw-slip.shut:not(.torn) [data-act=seal]");
    expect([seals(), win.document.activeElement?.classList.contains("fresh")]).toEqual([before - 1, true]);
    await w.click('[data-act="page.back"]');
    await w.click('[data-tab="map"]');
    await w.click('[data-tab="settings"]');
    await w.click('[data-sec="features"]');
    expect(w.root.querySelector('[data-act="features.on"]')).toBeNull();
    expect(w.root.querySelectorAll(".nlw-scroll [data-setting]")).toHaveLength(FEATURES.length);
    await w.flip("map");
    expect(w.tabs()).toEqual(["status", "sheet", "jutsu", "people", "story", "settings"]);
    expect(win.document.activeElement?.getAttribute("data-setting")).toBe("map"); // the keyboard stays where it was
    expect(w.root.querySelector('[data-setting="rooms"]').disabled).toBe(true);
    await w.flip("people");
    await w.flip("bingo");
    await w.flip("cast");
    expect(w.root.querySelector(".nlw-tools--note").textContent).toContain("4 off");
    // The arrow keys pass over what isn't there.
    await w.click('[data-tab="jutsu"]');
    w.key('.nlw-tabs [data-tab="jutsu"]', "ArrowRight");
    expect(w.at()).toBe("story/now");
    // Among the sections they stay in the tab.
    w.key(".nlw-secs [aria-selected=true]", "ArrowRight");
    expect(w.at()).toBe("story/missions");
    w.key(".nlw-secs [aria-selected=true]", "ArrowLeft");
    w.key(".nlw-secs [aria-selected=true]", "ArrowLeft");
    expect(w.at()).toBe("story/ledger");
    w.close();
    // The next window opens without them, before the settings have even arrived.
    const next = mount();
    expect(next.tabs()).toEqual(["status", "sheet", "jutsu", "story", "settings"]);
    await next.pump();
    expect(next.at()).toBe("story/ledger");
    await next.click('[data-tab="settings"]');
    expect(next.at()).toBe("settings/features");
    await next.click('[data-act="features.on"]');
    expect(next.tabs()).toHaveLength(7);
    expect(next.root.querySelector('[data-act="features.on"]')).toBeNull();
    // A page that was open when its part went off isn't left hanging.
    await next.click('[data-tab="map"]');
    expect(next.root.querySelector(".nlw-atlas")).not.toBeNull();
    next.push(await set({ map: false }));
    expect(next.at()).toStartWith("status/");
    expect(next.root.querySelector(".nlw-atlas")).toBeNull();
    next.close();
  }, 20_000);
  test("a fight opens its section once, and is gone when it ends", async () => {
    setChat(START, reply());
    const { mount } = await windows(), w = mount(), calm = reply(), foe = (o = {}) => reply(o).replace("***\n", `***\n${COMBAT}\n`);
    await w.pump();
    expect([w.at(), w.root.querySelector(".nlw-secs")]).toEqual(["status/", null]); // one section needs no bar
    await w.turn(START, calm, "go", foe());
    expect(w.at()).toBe("status/fight");
    // The pencil works without leaving the fight, and going back to Body sticks for the rest of it.
    await w.click('[data-target="vitals"]');
    expect([w.at(), !!w.root.querySelector('[name="hp"]')]).toEqual(["status/fight", true]);
    await w.click('[data-target="vitals"]');
    await w.click('[data-sec="body"]');
    await w.turn(START, calm, "go", foe(), "go", foe({ hp: "70/100" }));
    expect(w.at()).toBe("status/body");
    await w.turn(START, calm, "go", foe(), "go", foe({ hp: "70/100" }), "go", calm);
    expect([w.at(), w.root.querySelector(".nlw-fight")]).toEqual(["status/", null]);
    // The next one never pulls the player out of another tab; the Status tab carries a mark.
    await w.click('[data-tab="sheet"]');
    await w.turn(START, calm, "go", foe(), "go", foe({ hp: "70/100" }), "go", calm, "go", foe());
    expect([w.at(), w.root.querySelector('.nlw-tabs [data-tab="status"] .fight')?.textContent]).toEqual(["sheet/skills", "戦"]);
    await w.click('.nlw-tabs [data-tab="status"]');
    expect([w.at(), w.root.querySelector(".nlw-tabs .fight")]).toEqual(["status/fight", null]);
    w.close();
  }, 20_000);
  test("Back leads to where a page was opened, with the section, the search and the place on it", async () => {
    await open();
    for (const m of chat) m.content = m.content.replace(`${COMBAT}\n`, ""); // nobody looks up pages mid-fight
    const paged = new Set((await set({})).book.pages.map((p) => p.name));
    const { win, mount } = await windows(), w = mount(), scroll = () => w.root.querySelector(".nlw-scroll");
    await w.pump();
    await w.click('[data-tab="people"]');
    expect(w.at()).toBe("people/now");
    await w.click('[data-sec="wanted"]');
    const box = w.root.querySelector("[data-filter]");
    const name = [...w.root.querySelectorAll('.nlw-bb [data-act="poster"]')].map((x: any) => x.dataset.name).find((x) => paged.has(x))!;
    box.value = name;
    box.dispatchEvent(new win.Event("input", { bubbles: true }));
    await w.click(`[data-act="poster"][data-name="${name}"]`);
    scroll().scrollTop = 120;
    await w.click(`[data-act="page"][data-name="${name}"]`);
    expect([w.at(), scroll().scrollTop, w.root.querySelector('[data-act="page.back"]').textContent]).toEqual(["people/people", 0, "‹ Bingo Book"]);
    await w.click('[data-act="page.back"]');
    expect([w.at(), scroll().scrollTop, w.root.querySelector("[data-filter]").value]).toEqual(["people/wanted", 120, name]);
    // A second tap on People leaves the page for the databook, and the other list's search with it.
    await w.click(`[data-act="page"][data-name="${name}"]`);
    await w.click('.nlw-tabs [data-tab="people"]');
    expect([w.at(), w.root.querySelector('[data-act="page.back"]'), w.root.querySelector("[data-filter]")?.value ?? ""]).toEqual(["people/people", null, ""]);
    // Each section keeps its own place.
    scroll().scrollTop = 40;
    await w.click('[data-tab="story"]');
    expect(scroll().scrollTop).toBe(0);
    await w.click('[data-tab="people"]');
    expect([w.at(), scroll().scrollTop]).toEqual(["people/people", 40]);
    w.close();
  }, 20_000);
  test("no mix of switches leaves an empty tab or a section bar with one tag", async () => {
    await open();
    const off = Object.fromEntries(FEATURES.map((f) => [f.id, false]));
    for (const patch of [ALL_ON, off, { ...ALL_ON, cast: false, people: false }, { ...off, bingo: true }, { ...off, road: true }, { ...ALL_ON, news: false, road: false }]) {
      const m = await set(patch);
      for (const ui of pages(m)) {
        const bar = renderSections(ui, m), page = render(m, ui).replace(/<[^>]+>/g, "").trim();
        expect([ui.tab, ui.sec, page.length > 10]).toEqual([ui.tab, ui.sec, true]);
        if (bar) expect(bar.match(/role="tab"/g)!.length).toBeGreaterThan(1);
      }
    }
    expect(tabsOn((await set(off)).settings)).toEqual(["status", "sheet", "jutsu", "story", "settings"]);
    await set(ALL_ON);
  });
  test("nothing of the parts left behind is shown or told to the AI", async () => {
    await open();
    const m = await set({}), html = all(m), told = await note();
    for (const x of [html, told]) expect(x).not.toMatch(/OWN POWERS|nlw-pow|data-act="(?:look|craft)|data-sheet=|Studio|Make your own/i);
    expect(html).toContain('data-fold="rec:contract"'); // what the ledger says of a contract stays readable
    for (const type of ["nlw:look", "nlw:craft"]) await front({ type, chatId: "c", key: "beast:9", look: { hide: "#112233" }, craft: { name: "x" } } as any, "u");
    expect([...storage.keys()].filter((k) => /looks|crafts/.test(k))).toEqual([]);
  });
  test("a save made by Naruto Living World 0.37.1 comes over whole", async () => {
    const old = await Bun.file(new URL("./save-0.37.1.txt", import.meta.url)).text(), kept = (text: string) => text.split("\n").filter((l) => /^(?:JUTSU|MISSION|ROAD|SEEN)/.test(l));
    setChat(START, reply(), "go");
    await front({ type: "nlw:save.import", chatId: "c", text: old }, "u");
    expect(state().saves).toHaveLength(1);
    await front({ type: "nlw:save.open", id: state().saves[0].id, use: "resume" }, "u");
    const text = out.find((x) => x.type === "nlw:save.text").text as string, header = old.slice(old.indexOf("### WORLD"), old.indexOf("***"));
    setChat(text, `${header}\nThe road goes on.`, "go");
    await front({ type: "nlw:get", chatId: "c" }, "u");
    const s = state().view.state, ids = (kind: string) => s.records.filter((r: any) => r.kind === kind).map((r: any) => [r.id, r.state]);
    expect(ids("contract")).toEqual([["Toads", "Recognised"]]);
    expect(ids("mission")).toEqual([["#8000004", "ACCEPTED"]]);
    expect(ids("undertaking")).toEqual([["Q-SORA-01", "ACTIVE"]]);
    expect(ids("bond")).toEqual([["Kakashi", "trusts them"]]);
    expect(s.briefs["#8000004"]).toMatchObject({ due: "Day 34", pay: "20,000 ryo" });
    expect(s.jutsu.find((j: any) => j.name === "Paper Crane Messenger")).toMatchObject({ rank: "D", base: 7, seals: "Ram, Bird", from: "own work" });
    expect(await note()).toContain("Mist hunters ask in Waves for a masked boy");
    // Saving again keeps every line.
    await front({ type: "nlw:save", chatId: "c", label: "after" }, "u");
    await front({ type: "nlw:save.open", id: state().saves[0].id, use: "copy" }, "u");
    const again = out.filter((x) => x.type === "nlw:save.text").at(-1).text as string;
    expect(kept(again)).toEqual(kept(old));
    for (const words of ["Contracts: Toads — Recognised", "Bounty: Sora Takahashi 5,000,000 ryo"]) expect(again).toContain(words);
  });
});

