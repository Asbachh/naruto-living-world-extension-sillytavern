import type { ChatGetMessageDTO, SpindleAPI } from "lumiverse-spindle-types";
import { search } from "./shared/catalog";
import { buildView, fold as foldChat, type FoldResult, type SourceMessage } from "./shared/engine";
import { FEATURES, isOn, type Switches } from "./shared/features";
import { isNarutoText, lastSave, parseHeader, parseLine } from "./shared/parse";
import { isPicture, mimeOf, picturesIn } from "./shared/portraits";
import { inject, renderTracker, stripHistory } from "./shared/prompt";
import type { BackendToFrontend, FrontendToBackend, PagesNote, PersonaPicture } from "./shared/protocol";
import { choosePages, tokenToFix } from "./shared/pages";
import { buildSave, RESUME } from "./shared/save";
import { bingoOf } from "./shared/bingo";
import { fatesOf, renderFates, sealAt } from "./shared/fates";
import { chapterNow, doorSeal, pageNow, renderScenes, withScenes } from "./shared/scenes";
import { databookOf } from "./shared/people";
import { atlasOf, PLAIN } from "./shared/atlas";
import { knownOf, playerState, renderWorld, worldOf } from "./shared/world";
import { DEFAULT_SETTINGS, type Header, type ManualEdit, type SaveMeta, type Settings, type TrackerState } from "./shared/types";

declare const spindle: SpindleAPI;

const MAX_EDITS = 500;
const MAX_LINES = 50;
const MAX_LINE = 1000;
const MAX_SAVE = 1_000_000;
const AUTOSAVES_PER_CHAT = 5;
const safeId = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, "_");
const editsPath = (chatId: string) => `edits/${safeId(chatId)}.json`;
/** Which seals the player has broken, on people's pages and on the chapter. */
const sealsPath = (chatId: string) => `seals/${safeId(chatId)}.json`;
const MAX_SEALS = 500;
const savePath = (id: string) => `saves/${safeId(id)}.json`;
const SAVE_INDEX = "saves/index.json";
const MAX_PORTRAIT = 12_000_000;

/* ---------- storage ---------- */

const clamp = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);

function sanitize(raw: Partial<Settings> | null | undefined): Settings {
  const s = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  return {
    inject: !!s.inject, injectDepth: Math.trunc(clamp(s.injectDepth, 0, 50, 1)), world: !!s.world, spoilers: !!s.spoilers, sheets: !!s.sheets, autosave: !!s.autosave,
    ...(Object.fromEntries(FEATURES.map(({ id }) => [id, !!s[id]])) as Switches),
  };
}

const read = <T>(path: string, fallback: T, userId?: string) => spindle.userStorage.getJson<T>(path, { fallback, userId });
const write = (path: string, value: unknown, userId?: string) => spindle.userStorage.setJson(path, value, { userId });
const loadSettings = async (userId?: string) => sanitize(await read<Partial<Settings>>("settings.json", DEFAULT_SETTINGS, userId));
async function loadList<T>(path: string, userId?: string): Promise<T[]> {
  const raw = await read<T[]>(path, [], userId);
  return Array.isArray(raw) ? [...raw] : [];
}

/** Read-change-write jobs run one at a time per user, so none overwrites another. */
const queues = new Map<string, Promise<unknown>>();
function exclusive<T>(userId: string | undefined, job: () => Promise<T>): Promise<T> {
  const key = userId ?? "";
  const next = (queues.get(key) ?? Promise.resolve()).then(job, job);
  queues.set(key, next.catch(() => {}));
  return next;
}

async function newId(): Promise<string> {
  if (!spindle.uuid || !(spindle.host?.capabilities?.["uuid-v1"] ?? 0)) throw new Error("This needs a newer Lumiverse. Update it to save or edit.");
  return spindle.uuid.v7();
}

/* ---------- chat ---------- */

/**
 * The host reads any chat for an extension installed for everyone, so check
 * that the account asking owns it. Anything unclear counts as a no.
 */
async function requireOwner(chatId: unknown, userId?: string): Promise<void> {
  if (typeof chatId !== "string" || !chatId || !(await spindle.chats.get(chatId, userId))) throw new Error("That chat isn't in your account.");
}

/**
 * Names the version of a reply on screen. Its date stays with it when others
 * are deleted; its position doesn't, so that is used only when dates can't
 * tell them apart, as in imported chats.
 */
function swipeKey(m: Pick<ChatGetMessageDTO, "swipe_id" | "swipe_dates">): string {
  const at = m.swipe_id ?? 0;
  const date = m.swipe_dates?.[at];
  return date !== undefined && m.swipe_dates.filter((d) => d === date).length === 1 ? String(date) : `${date ?? ""}#${at}`;
}

/** Messages in order. On a reroll, the reply being replaced and everything after it are left out. */
async function sourceMessages(chatId: string, excludeMessageId?: string): Promise<SourceMessage[]> {
  const lean = (spindle.host?.capabilities?.["chat-lean-messages-v1"] ?? 0) >= 1;
  const all = (lean ? await spindle.chat.getMessages(chatId, { light: true, includeExtra: false }) : await spindle.chat.getMessages(chatId)) as ChatGetMessageDTO[];
  const sorted = [...all].sort((a, b) => a.index_in_chat - b.index_in_chat);
  const cut = excludeMessageId ? sorted.findIndex((m) => m.id === excludeMessageId) : -1;
  return (cut >= 0 ? sorted.slice(0, cut) : sorted).map((m) => ({ id: m.id, index: m.index_in_chat, isUser: !!m.is_user, text: typeof m.content === "string" ? m.content : "", swipe: swipeKey(m) }));
}

/** Chats the window has seen to be the card's by its name, which only the window can look up without a permission. */
const named = new Set<string>();
const chatKey = (chatId: string, userId?: string) => `${userId ?? ""}|${chatId}`;
const MAX_NAMED = 500;
function remember(chatId: string, yes: boolean, userId?: string): void {
  const key = chatKey(chatId, userId);
  named.delete(key);
  if (yes) named.add(key);
  if (named.size > MAX_NAMED) named.delete(named.values().next().value!);
}

async function load(chatId: string, userId?: string, excludeMessageId?: string) {
  const [settings, source, edits] = await Promise.all([loadSettings(userId), sourceMessages(chatId, excludeMessageId), loadList<ManualEdit>(editsPath(chatId), userId)]);
  return { settings, edits, source, ours: named.has(chatKey(chatId, userId)) || source.some((m) => isNarutoText(m.text)) };
}

/** The last few results: one reply sets off several refreshes that would each read the whole chat again. */
let folds: Array<{ source: SourceMessage[]; edits: string; upTo: number | undefined; ours: boolean; result: FoldResult }> = [];
const sameChat = (a: SourceMessage[], b: SourceMessage[]) =>
  a.length === b.length && a.every((m, i) => { const n = b[i]!; return m.id === n.id && m.index === n.index && m.isUser === n.isUser && m.swipe === n.swipe && m.text === n.text; });
function fold(source: SourceMessage[], list: ManualEdit[], ours: boolean, upTo?: number): FoldResult {
  const edits = JSON.stringify(list);
  const known = folds.find((f) => f.upTo === upTo && f.ours === ours && f.edits === edits && sameChat(f.source, source));
  if (known) return known.result;
  const result = foldChat(source, list, upTo, ours);
  folds = [{ source, edits, upTo, ours, result }, ...folds].slice(0, 3);
  return result;
}

spindle.registerInterceptor(
  async (messages, ctx) => {
    const { settings, source, edits, ours } = await load(ctx.chatId, ctx.userId, ctx.excludeMessageId);
    const { state } = fold(source, edits, ours);
    // Chats of any other bot are left alone.
    if (!state.active) return messages;
    const stripped = stripHistory(messages);
    if (!settings.inject) return stripped;
    const world = worldOf(state), told = settings.world;
    const held = JSON.stringify(stripped.map((m) => m.content)), scenes = isOn(settings, "scenes") && renderScenes(state, world, (p) => held.includes(`SCENE STAGING: CH. ${p.label} —`));
    const done = inject(stripped, [renderTracker(buildView(state), settings, isOn(settings, "pages") ? tokenToFix(source.map((m) => ({ content: m.text, is_user: m.isUser }))) : ""), told && renderWorld(state, world), scenes, told && isOn(settings, "fate") && renderFates(state, world)].filter(Boolean).join("\n\n"), settings.injectDepth);
    return { messages: done.messages, breakdown: [{ messageIndex: done.index, name: "Shinobi Chronicle · Tracker" }] };
  },
  { priority: 62 },
);

/* ---------- smart pages ---------- */

const LORE = "generation";
const MAX_NOTES = 50;
/** What Smart pages did for each chat's last prompt. For the window only, so losing it costs nothing. */
const lore = new Map<string, NonNullable<PagesNote["last"]>>();
/** An older Lumiverse has no way to do this, and it does nothing until the permission is given. */
const loreReady = (): PagesNote["ready"] => (typeof spindle.registerWorldInfoInterceptor !== "function" ? "update" : spindle.permissions?.has(LORE) ? "yes" : "permission");

function watchLore(): void {
  if (loreReady() !== "yes") return;
  spindle.registerWorldInfoInterceptor(async (ctx) => {
    if (!isOn(await loadSettings(ctx.userId), "pages")) return;
    const c = choosePages(ctx.entries, ctx.messages, ctx.activationSettings?.globalScanDepth ?? null);
    // Other bots name their pages the same way. The sign may stand further up than these messages go.
    if (c && !named.has(chatKey(ctx.chatId, ctx.userId)) && !ctx.messages.some((m) => isNarutoText(m.content)) && !(await sourceMessages(ctx.chatId)).some((m) => isNarutoText(m.text))) return;
    if (ctx.purpose !== "query") {
      const key = chatKey(ctx.chatId, ctx.userId);
      lore.delete(key);
      lore.set(key, { spared: c?.spared ?? 0, back: c?.forced.length ?? 0 });
      if (lore.size > MAX_NOTES) lore.delete(lore.keys().next().value!);
    }
    return c ? { disabled: c.disabled, forced: c.forced, mutated: c.mutated } : undefined;
  });
}
watchLore();
spindle.permissions?.onChanged(({ permission, granted }) => {
  if (permission === LORE && granted) watchLore();
  if (PERSONA.includes(permission)) reply({ type: "nlw:changed", chatId: null });
});

/* ---------- saves ---------- */

async function store(text: string, header: Header, chatId: string, label: string, auto: boolean, userId?: string): Promise<void> {
  const meta: SaveMeta = { id: await newId(), chatId, label: label.trim().slice(0, 80), name: header.name, day: header.day, place: header.place.at(-1) ?? header.transit, auto, at: Date.now() };
  await write(savePath(meta.id), { text }, userId);
  let index = [meta, ...(await loadList<SaveMeta>(SAVE_INDEX, userId))];
  const extra = index.filter((s) => s.auto && s.chatId === chatId).slice(AUTOSAVES_PER_CHAT);
  index = index.filter((s) => !extra.includes(s));
  await write(SAVE_INDEX, index, userId);
  for (const s of extra) await spindle.userStorage.delete(savePath(s.id), userId).catch(() => {});
}

async function saveState(state: TrackerState, chatId: string, label: string, auto: boolean, userId?: string): Promise<void> {
  const text = buildSave(state);
  if (!text || !state.header) throw new Error("Nothing to save yet. The first WORLD STATE header has to appear first.");
  await store(text, state.header, chatId, label, auto, userId);
}

/** One checkpoint per new in-world day. */
async function autosave(chatId: string, userId?: string): Promise<void> {
  await requireOwner(chatId, userId);
  const { settings, source, edits, ours } = await load(chatId, userId);
  if (!settings.autosave) return;
  const { state } = fold(source, edits, ours);
  const day = state.header?.day;
  if (day == null || state.turn === 0) return;
  const last = (await loadList<SaveMeta>(SAVE_INDEX, userId)).find((s) => s.auto && s.chatId === chatId);
  if (last?.day === day) return;
  await saveState(state, chatId, `Day ${day}`, true, userId);
}

/* ---------- messages from the window ---------- */

const reply = (msg: BackendToFrontend, userId?: string) => spindle.sendToFrontend(msg, userId);

/** The first says which persona is in use, the second where its picture is. */
const PERSONA = ["personas", "images"];
/** Only its address, for the player's own window. Whatever goes wrong, the card has other faces. */
async function personaPicture(userId?: string): Promise<PersonaPicture> {
  const allowed = PERSONA.every((p) => spindle.permissions?.has(p));
  if (!allowed) return { allowed, picture: null };
  try {
    const id = (await spindle.personas.getActive(userId))?.image_id, image = id ? await spindle.images.get(id, { specificity: "lg", userId }) : null;
    return { allowed, picture: image && !image.mime_type.startsWith("video/") ? image.url : null };
  } catch {
    return { allowed, picture: null };
  }
}

async function sendState(chatId: string, wanted: number | undefined, userId?: string): Promise<void> {
  const { settings, source, edits, ours } = await load(chatId, userId), full = fold(source, edits, ours);
  if (!full.state.active) return reply({ type: "nlw:away", chatId }, userId);
  const [saves, seals, persona] = await Promise.all([loadList<SaveMeta>(SAVE_INDEX, userId), loadList<string>(sealsPath(chatId), userId), personaPicture(userId)]);
  const totalTurns = full.state.turn;
  const turn = wanted === undefined || wanted >= totalTurns ? totalTurns : Math.max(1, wanted);
  const state = turn === totalTurns ? full.state : fold(source, edits, ours, turn).state;
  const world = worldOf(state), known = knownOf(state, world, settings.spoilers), book = databookOf(state, known, settings, world), scenes = isOn(settings, "scenes");
  reply({ type: "nlw:state", chatId, turn, totalTurns, persona, view: buildView(playerState(state), settings.sheets), known: scenes ? { ...known, events: withScenes(known.events, state) } : known, atlas: isOn(settings, "ages") ? atlasOf(state, world, known.seats, settings.spoilers) : PLAIN, book, fates: isOn(settings, "fate") ? fatesOf(state, book, { spoilers: settings.spoilers, opened: new Set(seals), road: isOn(settings, "road") }, world) : {}, chapter: scenes ? chapterNow(state, world, { spoilers: settings.spoilers, opened: new Set(seals) }) : null, bingo: bingoOf(state, book, settings, world), pages: isOn(settings, "pages") ? { ready: loreReady(), last: lore.get(chatKey(chatId, userId)) ?? null } : null, settings, edits, unused: full.unused, saves }, userId);
}

function cleanLines(lines: unknown): string[] {
  const list = Array.isArray(lines) ? lines : [];
  if (list.length > MAX_LINES) throw new Error(`That's too many changes at once. The limit is ${MAX_LINES}.`);
  const out = list.map((l) => String(l).replace(/\s+/g, " ").trim()).filter(Boolean);
  if (!out.length) throw new Error("There's nothing to change.");
  if (out.some((l) => l.length > MAX_LINE)) throw new Error(`That entry is too long. The limit is ${MAX_LINE} characters.`);
  for (const l of out) if (!parseLine(l, true)) throw new Error(`Couldn't read "${l}".`);
  return out;
}

/** A save's file name comes from the window, so it must be one on this account's list. */
async function requireSave(id: unknown, userId?: string): Promise<void> {
  if (!(await loadList<SaveMeta>(SAVE_INDEX, userId)).some((s) => s.id === id)) throw new Error("That save is missing from storage.");
}

async function handle(msg: FrontendToBackend, userId?: string): Promise<void> {
  if (msg && "chatId" in msg && !(msg.type === "nlw:settings" && msg.chatId === null)) await requireOwner(msg.chatId, userId);
  switch (msg?.type) {
    case "nlw:get":
      remember(msg.chatId, msg.named === true, userId);
      return sendState(msg.chatId, msg.turn, userId);
    case "nlw:search": return reply({ type: "nlw:found", query: msg.query, results: search(String(msg.query)) }, userId);
    case "nlw:portraits": return reply({ type: "nlw:portraits", files: await picturesIn((dir) => spindle.storage.list(dir)) }, userId);
    case "nlw:portrait": {
      const path = String(msg.path), bytes = isPicture(path) ? await spindle.storage.readBinary(path).catch(() => null) : null;
      return reply({ type: "nlw:portrait", path, data: bytes?.length && bytes.length <= MAX_PORTRAIT ? `data:${mimeOf(path)};base64,${Buffer.from(bytes).toString("base64")}` : null }, userId);
    }
    case "nlw:settings":
      await exclusive(userId, async () => write("settings.json", sanitize({ ...(await loadSettings(userId)), ...msg.patch }), userId));
      return msg.chatId ? sendState(msg.chatId, undefined, userId) : undefined;
    case "nlw:edit": {
      const lines = cleanLines(msg.lines);
      await exclusive(userId, async () => {
        const [source, edits] = await Promise.all([sourceMessages(msg.chatId), loadList<ManualEdit>(editsPath(msg.chatId), userId)]);
        const last = source.at(-1);
        const shown = source.filter((m) => !m.isUser).at(-1);
        edits.push({ id: await newId(), after: last?.id ?? null, afterIndex: last?.index ?? -1, on: shown ? { id: shown.id, swipe: shown.swipe ?? "" } : null, lines, at: Date.now() });
        await write(editsPath(msg.chatId), edits.slice(-MAX_EDITS), userId);
      });
      return sendState(msg.chatId, undefined, userId);
    }
    case "nlw:undo":
      await exclusive(userId, async () => write(editsPath(msg.chatId), (await loadList<ManualEdit>(editsPath(msg.chatId), userId)).filter((e) => e.id !== msg.id), userId));
      return sendState(msg.chatId, undefined, userId);
    case "nlw:seal":
      await exclusive(userId, async () => {
        const { source, edits, ours } = await load(msg.chatId, userId), { state } = fold(source, edits, ours, msg.turn), world = worldOf(state);
        const seal = sealAt(state, databookOf(state, knownOf(state, world), {}, world), String(msg.name), Number(msg.slip), world), path = sealsPath(msg.chatId), broken = await loadList<string>(path, userId);
        if (seal && !broken.includes(seal)) await write(path, [...broken, seal].slice(-MAX_SEALS), userId);
      });
      return sendState(msg.chatId, msg.turn, userId);
    case "nlw:doors":
      await exclusive(userId, async () => {
        const { source, edits, ours } = await load(msg.chatId, userId), page = pageNow(fold(source, edits, ours, msg.turn).state), path = sealsPath(msg.chatId), broken = await loadList<string>(path, userId);
        if (page && !broken.includes(doorSeal(page))) await write(path, [...broken, doorSeal(page)].slice(-MAX_SEALS), userId);
      });
      return sendState(msg.chatId, msg.turn, userId);
    case "nlw:save":
      await exclusive(userId, async () => {
        const { source, edits, ours } = await load(msg.chatId, userId);
        await saveState(fold(source, edits, ours, msg.turn).state, msg.chatId, msg.label, false, userId);
      });
      reply({ type: "nlw:notice", message: "World State saved." }, userId);
      return sendState(msg.chatId, msg.turn, userId);
    case "nlw:save.import": {
      if (String(msg.text).length > MAX_SAVE) throw new Error("That text is too long to be a save.");
      const text = lastSave(String(msg.text));
      const header = text ? parseHeader(text) : null;
      if (!text || !header) throw new Error("That isn't a full save. Paste everything from ===NARUTO_CAMPAIGN_SAVE=== to ===END_SAVE===.");
      await exclusive(userId, () => store(text, header, msg.chatId, "Imported", false, userId));
      return sendState(msg.chatId, undefined, userId);
    }
    case "nlw:save.open": {
      await requireSave(msg.id, userId);
      const { text } = await read<{ text: string }>(savePath(msg.id), { text: "" }, userId);
      if (!text) throw new Error("That save is missing from storage.");
      return reply({ type: "nlw:save.text", id: msg.id, use: msg.use, text: msg.use === "resume" ? `${RESUME}\n\n${text}` : text }, userId);
    }
    case "nlw:save.delete":
      await exclusive(userId, async () => {
        await requireSave(msg.id, userId);
        await write(SAVE_INDEX, (await loadList<SaveMeta>(SAVE_INDEX, userId)).filter((s) => s.id !== msg.id), userId);
        await spindle.userStorage.delete(savePath(msg.id), userId).catch(() => {});
      });
      return sendState(msg.chatId, undefined, userId);
  }
}

spindle.onFrontendMessage(async (raw, userId) => {
  try {
    await handle(raw as FrontendToBackend, userId);
  } catch (err) {
    reply({ type: "nlw:error", message: err instanceof Error ? err.message : String(err) }, userId);
  }
});

for (const event of ["MESSAGE_SENT", "MESSAGE_EDITED", "MESSAGE_DELETED", "MESSAGE_SWIPED", "SWIPE_EDITED", "CHAT_CHANGED", "GENERATION_ENDED"]) {
  spindle.on(event, (payload, userId) => {
    const p = payload as { chatId?: string; chat_id?: string; message?: { chat_id?: string } } | null;
    const chatId = p?.chatId ?? p?.chat_id ?? p?.message?.chat_id;
    if (!chatId) return;
    reply({ type: "nlw:changed", chatId }, userId);
    if (event === "GENERATION_ENDED") {
      void exclusive(userId, () => autosave(chatId, userId)).catch((err) => reply({ type: "nlw:notice", message: `Autosave failed: ${err instanceof Error ? err.message : err}` }, userId));
    }
  });
}

/** Another persona, or another picture on one. Lumiverse keeps the persona in use as a setting. */
spindle.on("PERSONA_CHANGED", (_, userId) => reply({ type: "nlw:changed", chatId: null }, userId));
spindle.on("SETTINGS_UPDATED", (payload, userId) => {
  const p = payload as { key?: string; keys?: string[] } | null;
  if ([p?.key, ...(p?.keys ?? [])].includes("activePersonaId")) reply({ type: "nlw:changed", chatId: null }, userId);
});
