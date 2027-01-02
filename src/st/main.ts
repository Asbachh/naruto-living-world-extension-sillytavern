import "../backend";
import { setup } from "../frontend";
import { createBackendHost } from "./backend-host";
import { isOurCard } from "./card";
import type { LoreSettings, StContext, StEntry, StLore } from "./context";
import { createWindowHost, type WindowHooks } from "./frontend-host";
import type { StMessage } from "./messages";
import { readSettings, writeSettings } from "./settings";
import { before, check, fix, undo, type Change } from "./setup";
import { closeBox, showBox } from "./setup-box";
import { createPortraits } from "./portraits";
import { createStore } from "./storage";

/** The whole game. index.js loads this file only once a Naruto chat is open. */
export interface Game {
  open(): void;
  close(): void;
  /** Another chat, still with the Naruto card. */
  switched(): void;
  intercept(chat: StMessage[], type: string): Promise<void>;
  /** Shows what is wrong with the settings. Unasked, it is silent when all is well or the player chose to leave it. */
  checkSettings(asked: boolean): void;
  /** Puts back what `checkSettings` changed. */
  restoreSettings(): Promise<void>;
}
/** Kept in SillyTavern's own settings, under this extension's name. */
export interface Kept { on?: boolean; left?: string; was?: Change; set?: Change }

/** What index.js takes out of SillyTavern's own files. */
export interface Given { st: () => StContext; lore: () => LoreSettings; kept: () => Kept; /** Makes a lorebook the open character's own. */ attach: (book: string) => Promise<void>; /** The picture file of the persona in use. */ persona: () => string }

/** Where src/frontend.ts remembers how the window was left. */
const UI_KEY = "shinobi_chronicle.ui.v1";
/** Up to here SillyTavern shows its page for phones, where an open window would cover the chat. */
const PHONE = 1000;
function foldOnPhones(): void {
  try { if (window.innerWidth <= PHONE && !localStorage.getItem(UI_KEY)) localStorage.setItem(UI_KEY, JSON.stringify({ collapsed: true })); } catch { /* private window */ }
}

export function create({ st, lore, kept, attach, persona }: Given): Game {
  const openCard = () => { const c = st(); return c.groupId ? undefined : c.characters[Number(c.characterId)]; };
  const openChat = () => { const c = st(); return c.groupId ? (c.chatId ? `group/${c.chatId}` : null) : c.chatId && openCard() ? `${openCard()!.avatar}/${c.chatId}` : null; };
  // The window asks for the card's name and knows the bot by it. A renamed one goes by the name it came with.
  const card = () => { const who = openCard(); return who ? { id: who.avatar, name: isOurCard(who) ? "Naruto RPG — The Living World" : who.name } : null; };
  const store = createStore(st, openChat), portraits = createPortraits(st);
  let win: WindowHooks | null = null, shut: (() => void) | null = null;
  const hooks = createBackendHost(st, openChat, lore, store, portraits, persona, (msg) => win?.receive(msg));

  /* ---------- settings ---------- */
  const save = (change: Kept) => { Object.assign(kept(), change); st().saveSettingsDebounced(); };
  const failed = (err: unknown) => showBox({ title: "That didn't work", lines: err instanceof Error ? err.message : String(err), buttons: [{ label: "Close", run: closeBox }] });
  async function putRight(): Promise<void> {
    // Attaching a lorebook of this size takes seconds.
    showBox({ title: "One moment", lines: "SillyTavern is putting the settings right.", buttons: [] });
    const now = readSettings(st(), lore()), set = fix(check(now)), was = before(now, set), old = kept();
    // A second round must not take the first round's values for the player's own.
    save({ was: { ...was, ...old.was }, set: { ...old.set, ...set }, left: "" });
    await writeSettings(st, set, attach);
    const rest = check(readSettings(st(), lore())).filter((f) => !f.change);
    showBox({ title: rest.length ? "Almost ready" : "Ready to play", lines: rest.length ? "This is left for you:" : "The settings fit the bot now.", found: rest, buttons: [{ label: "Close", main: true, run: closeBox }, { label: "Put the old values back", run: () => void restoreSettings().catch(failed) }] });
  }
  async function restoreSettings(): Promise<void> {
    closeBox();
    const { was, set } = kept(), change = was && set ? undo(readSettings(st(), lore()), was, set) : {}, n = Object.keys(change).length;
    // Left alone from now on, or the box would come back at once.
    save({ was: undefined, set: undefined });
    if (n) await writeSettings(st, change, attach);
    save({ left: names() });
    showBox({ title: n ? "Your old settings are back" : "Nothing to put back", lines: n ? "The bot may not run well with them." : "This extension hasn't changed any setting that you still have.", buttons: [{ label: "Close", main: true, run: closeBox }] });
  }
  const names = () => check(readSettings(st(), lore())).map((f) => f.id).join();
  function checkSettings(asked: boolean): void {
    const found = check(readSettings(st(), lore())), ids = found.map((f) => f.id).join();
    if (!found.length) return asked ? showBox({ title: "Ready to play", lines: "The settings fit the bot.", buttons: [{ label: "Close", main: true, run: closeBox }] }) : closeBox();
    if (!asked && kept().left === ids) return;
    const can = found.some((f) => f.change);
    showBox({
      title: "SillyTavern isn't set up for this bot yet", lines: can ? "These settings would break the game. Nothing is ever lowered, and you can have the old values back." : "This would break the game.", found,
      buttons: [...(can ? [{ label: "Put them right", main: true, run: () => void putRight().catch(failed) }] : []), { label: "Leave it", run: () => { save({ left: ids }); closeBox(); } }],
    });
  }
  let asking: ReturnType<typeof setTimeout> | undefined;
  const checkSoon = () => { clearTimeout(asking); asking = setTimeout(() => { if (win) checkSettings(false); }, 400); };

  /* ---------- SillyTavern's events ---------- */
  const changed = () => hooks.tell("MESSAGE_EDITED");
  const over = () => { hooks.ended(); hooks.tell("GENERATION_ENDED"); win?.tell("GENERATION_ENDED"); };
  const events: Array<[string[], (...args: any[]) => unknown]> = [
    [["MESSAGE_SENT", "MESSAGE_RECEIVED", "MESSAGE_EDITED", "MESSAGE_UPDATED", "MESSAGE_DELETED", "MESSAGE_SWIPED", "MESSAGE_SWIPE_DELETED"], changed],
    [["GENERATION_STARTED"], (_type: string, _options: unknown, dry: boolean) => { if (!dry) hooks.ended(); }],
    [["GENERATION_ENDED"], over],
    [["GENERATION_STOPPED"], () => hooks.ended()],
    [["WORLDINFO_ENTRIES_LOADED"], (all: StLore) => hooks.loreLoaded(all)],
    [["WORLD_INFO_ACTIVATED"], (pages: StEntry[]) => hooks.loreChosen(pages)],
    [["PERSONA_CHANGED"], () => hooks.tell("PERSONA_CHANGED")],
    [["CHATCOMPLETION_SOURCE_CHANGED", "CHATCOMPLETION_MODEL_CHANGED", "OAI_PRESET_CHANGED_AFTER", "MAIN_API_CHANGED"], checkSoon],
  ];
  const each = (run: "on" | "removeListener") => { const { eventSource, eventTypes } = st(); for (const [names, fn] of events) for (const n of names) if (eventTypes[n]) eventSource[run](eventTypes[n]!, fn); };
  const onSight = () => { if (!document.hidden) store.forget(); };

  return {
    open() {
      if (win) return;
      foldOnPhones();
      const w = createWindowHost(openChat, card, portraits, (msg) => hooks.receive(msg));
      win = w.hooks;
      each("on");
      document.addEventListener("visibilitychange", onSight);
      shut = setup(w.host);
      checkSoon();
    },
    close() {
      if (!win) return;
      clearTimeout(asking);
      each("removeListener");
      document.removeEventListener("visibilitychange", onSight);
      hooks.ended();
      closeBox();
      shut?.();
      win = shut = null;
    },
    switched() { hooks.ended(); store.forget(); win?.tell("CHAT_SWITCHED"); checkSoon(); },
    intercept: async (chat, type) => { if (win) await hooks.intercept(chat, type); },
    checkSettings, restoreSettings,
  };
}
