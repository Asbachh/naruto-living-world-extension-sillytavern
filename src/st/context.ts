import type { StMessage } from "./messages";

/** The parts of `SillyTavern.getContext()` this extension uses. Ask for it anew each time: some of them are replaced when the chat changes. */
export interface StCharacter { name: string; avatar: string; first_mes?: string; alternate_greetings?: string[]; data?: { extensions?: { world?: string; regex_scripts?: unknown[] }; character_book?: { name?: string; entries?: unknown[] }; first_mes?: string; alternate_greetings?: string[] } }
export interface StContext {
  chat: StMessage[]; chatMetadata: Record<string, unknown>; chatId?: string; groupId?: string | null; characterId?: string | number; characters: StCharacter[]; mainApi: string;
  extensionSettings: Record<string, any>; extensionPrompts: Record<string, unknown>;
  eventSource: { on(event: string, run: (...args: any[]) => unknown): void; removeListener(event: string, run: (...args: any[]) => unknown): void };
  eventTypes: Record<string, string>;
  getRequestHeaders(): Record<string, string>;
  /** Position 1 is inside the chat; role 0 is the system. `scan` lets the text wake lore, which this extension's must not. */
  setExtensionPrompt(key: string, value: string, position: number, depth: number, scan: boolean, role: number): void;
  saveMetadata(): Promise<void>; saveSettingsDebounced(): void; reloadCurrentChat(): Promise<void>; uuidv4(): string;
  getWorldInfoNames(): string[]; convertCharacterBook(book: unknown): { entries: unknown }; saveWorldInfo(name: string, data: unknown, now?: boolean): Promise<void>; updateWorldInfoList(): Promise<void>;
  chatCompletionSettings: Record<string, any>;
}
/** One page as SillyTavern hands it over before a scan. These are copies: changing one is for this reply only. */
export interface StEntry {
  uid: number; world: string; comment?: string; content?: string; disable?: boolean; constant?: boolean; key?: string[]; keysecondary?: string[]; selective?: boolean; selectiveLogic?: number;
  caseSensitive?: boolean | null; matchWholeWords?: boolean | null; useProbability?: boolean; probability?: number; cooldown?: number | null; delayUntilRecursion?: boolean | number; scanDepth?: number | null;
}
export type StLore = Record<"globalLore" | "characterLore" | "chatLore" | "personaLore", StEntry[]>;
/** What the player set for all lore, by the names in SillyTavern's settings file. */
export interface LoreSettings { world_info_include_names: boolean; world_info_depth: number; world_info_case_sensitive: boolean; world_info_match_whole_words: boolean; world_info_budget: number; world_info_budget_cap: number; world_info_recursive: boolean; world_info_max_recursion_steps: number; world_info?: { globalSelect?: string[] } }
