/** What the SillyTavern side hands to the game, in the shapes the game knows from Lumiverse. Only what it uses. */
export interface HostMessage {
  id: string; index_in_chat: number; content: string; is_user: boolean;
  swipe_id?: number; /** When each version of a reply was written. */ swipe_dates?: ReadonlyArray<string | number>;
}
export interface LlmMessage { role: "system" | "user" | "assistant"; content: string; /** Part of the conversation, not of the card or the lore. */ __isChatHistory?: boolean }

export interface PromptContext { chatId: string; /** The reply that is being replaced. */ excludeMessageId?: string }
export interface PromptResult { messages: LlmMessage[]; breakdown: Array<{ messageIndex: number; name: string }> }

/** One page of the lorebook, by the names Smart pages uses. */
export interface LoreEntry {
  readonly id: string; readonly comment: string; readonly content: string;
  readonly disabled: boolean; readonly constant: boolean;
  readonly key: readonly string[]; readonly keysecondary: readonly string[];
  readonly selective: boolean; readonly selective_logic: number;
  readonly case_sensitive: boolean; readonly whole_words: boolean;
  readonly use_probability: boolean; readonly probability: number; readonly cooldown: number;
  readonly delay_until_recursion: boolean; readonly scan_depth: number | null;
}
/** A message as the lorebook sees it: `name` stands in front of the text if the player's settings put it there. */
export interface Said { readonly content: string; readonly is_user: boolean; readonly name?: string }
export interface LoreContext { chatId: string; entries: readonly LoreEntry[]; messages: readonly Said[]; activationSettings?: { globalScanDepth?: number } }
export interface LoreChoice { disabled: string[]; forced: string[]; mutated: Array<{ id: string; content: string }> }

export interface Size { width: number; height: number }
export interface Point { x: number; y: number }
