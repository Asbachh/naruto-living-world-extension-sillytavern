import { stripFooters } from "../shared/parse";
import type { StContext, StEntry, StLore, LoreSettings } from "./context";
import type { BackendHost, LlmMessage, LoreEntry, Said } from "./host";
import { byPlayer, readChat, type StMessage } from "./messages";
import type { Store } from "./storage";

/** SillyTavern keeps notes for the AI by name, and this is ours. */
export const NOTE = "naruto_living_world";
const IN_CHAT = 1, SYSTEM = 0;

/** What a reply is being written from: caught before the lore is chosen, and used until the reply is there. */
interface Turn { chatId: string; said: Said[]; exclude?: string; /** The AI writes for the player, so what the note asks of a reply doesn't apply. */ quietly: boolean }

export interface Hooks {
  /** SillyTavern's `generate_interceptor`: copies of the messages the AI will get. Not called when it only counts tokens. */
  intercept(chat: StMessage[], type: string): Promise<void>;
  /** All lore is loaded and nothing chosen yet. Changes to these copies are for this reply only. */
  loreLoaded(lore: StLore): Promise<void>;
  /** These pages go to the AI. */
  loreChosen(pages: StEntry[]): Promise<void>;
  /** The reply is done, was stopped, or the chat was left. */
  ended(): void;
  /** Something happened in the open chat. */
  tell(event: string): void;
  /** A message from the window. */
  receive(msg: unknown): void;
}

const entryOf = (e: StEntry, lore: LoreSettings): LoreEntry => ({
  id: `${e.world}.${e.uid}`, comment: e.comment ?? "", content: e.content ?? "", disabled: !!e.disable, constant: !!e.constant,
  key: e.key ?? [], keysecondary: e.keysecondary ?? [], selective: !!e.selective, selective_logic: e.selectiveLogic ?? 0,
  case_sensitive: e.caseSensitive ?? lore.world_info_case_sensitive, whole_words: e.matchWholeWords ?? lore.world_info_match_whole_words,
  use_probability: !!e.useProbability, probability: e.probability ?? 100, cooldown: e.cooldown ?? 0, delay_until_recursion: !!e.delayUntilRecursion, scan_depth: e.scanDepth ?? null,
});

export function createBackendHost(st: () => StContext, openChat: () => string | null, loreSettings: () => LoreSettings, store: Store, toWindow: (msg: unknown) => void): { host: BackendHost; hooks: Hooks } {
  let addNote: Parameters<BackendHost["registerInterceptor"]>[0] | null = null;
  let chooseLore: Parameters<BackendHost["registerWorldInfoInterceptor"]>[0] | null = null;
  let front: Parameters<BackendHost["onFrontendMessage"]>[0] | null = null;
  const listeners = new Map<string, Parameters<BackendHost["on"]>[1]>();
  let turn: Turn | null = null;

  const host: BackendHost = {
    uuid: { v4: async () => st().uuidv4() },
    registerInterceptor: (run) => void (addNote = run),
    registerWorldInfoInterceptor: (run) => void (chooseLore = run),
    onFrontendMessage: (run) => void (front = run),
    sendToFrontend: (msg) => toWindow(structuredClone(msg)),
    on: (event, run) => void listeners.set(event, run),
    chat: { getMessages: async () => readChat(st().chat) },
    chats: { get: async (id) => (id === openChat() ? { id } : null) },
    userStorage: store.userStorage, storage: store.storage,
  };

  /** Nothing this extension does may cost the player a reply. */
  const safely = async (what: string, job: () => Promise<void>) => { try { await job(); } catch (err) { console.error(`[Naruto Living World] ${what}`, err); } };
  const clear = () => void delete st().extensionPrompts[NOTE];
  /** Works out the note for the AI and leaves it with SillyTavern, which puts it in at its depth. It never wakes lore. */
  async function leaveNote(lore: string): Promise<void> {
    const t = turn;
    if (!t || t.quietly || !addNote) return;
    const messages: LlmMessage[] = [{ role: "system", content: lore }, ...t.said.map((m): LlmMessage => ({ role: m.is_user ? "user" : "assistant", content: m.content, __isChatHistory: true }))];
    const r = await addNote(messages, { chatId: t.chatId, excludeMessageId: t.exclude });
    if (turn !== t) return; // stopped meanwhile
    if (Array.isArray(r)) return clear();
    const at = r.breakdown[0]!.messageIndex;
    st().setExtensionPrompt(NOTE, String(r.messages[at]!.content), IN_CHAT, r.messages.length - 1 - at, false, SYSTEM);
  }

  const hooks: Hooks = {
    intercept: (chat, type) => safely("The note for the AI failed", async () => {
      turn = null;
      clear();
      const chatId = openChat();
      // Other extensions ask the AI things of their own, such as summaries.
      if (!chatId || type === "quiet") return;
      for (const m of chat) if (m.mes) m.mes = stripFooters(m.mes);
      const names = loreSettings().world_info_include_names, last = st().chat.at(-1);
      turn = {
        chatId, quietly: type === "impersonate", said: chat.map((m) => ({ content: m.mes ?? "", is_user: byPlayer(m), ...(names ? { name: m.name ?? "" } : {}) })),
        ...(type === "swipe" && last && !byPlayer(last) ? { exclude: readChat(st().chat).at(-1)?.id } : {}),
      };
      await leaveNote("");
    }),
    loreLoaded: (lore) => safely("Smart pages failed", async () => {
      if (!turn || !chooseLore) return;
      const settings = loreSettings(), lists = Object.values(lore).filter(Array.isArray), all = new Map(lists.flat().map((e) => [`${e.world}.${e.uid}`, e]));
      const choice = await chooseLore({ chatId: turn.chatId, entries: [...all.values()].map((e) => entryOf(e, settings)), messages: turn.said, activationSettings: { globalScanDepth: settings.world_info_depth } });
      if (!choice) return;
      for (const { id, content } of choice.mutated) all.get(id)!.content = content;
      for (const id of choice.forced) all.get(id)!.constant = true;
      const out = new Set(choice.disabled);
      for (const list of lists) for (let i = list.length - 1; i >= 0; i--) if (out.has(`${list[i]!.world}.${list[i]!.uid}`)) list.splice(i, 1);
    }),
    loreChosen: (pages) => safely("The note for the AI failed", () => leaveNote(pages.map((e) => e.content ?? "").join("\n"))),
    ended() { turn = null; clear(); },
    tell(event) { const chatId = openChat(); if (chatId) listeners.get(event)?.({ chatId }); },
    receive: (msg) => void front?.(structuredClone(msg)),
  };
  return { host, hooks };
}
