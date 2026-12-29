/**
 * What the two halves of this extension ask of the program they run in.
 * src/backend.ts keeps the campaign's state, src/frontend.ts draws the window, and they only talk through messages
 * (src/shared/protocol.ts). backend-host.ts and frontend-host.ts give them these calls in SillyTavern.
 */
export interface HostMessage {
  id: string; index_in_chat: number; content: string; is_user: boolean;
  swipe_id?: number; /** When each version of a reply was written. */ swipe_dates?: ReadonlyArray<string | number>;
}
export type Part = { type: string; text?: string };
export interface LlmMessage { role: "system" | "user" | "assistant"; content: string | Part[]; /** Part of the conversation, not of the card or the lore. */ __isChatHistory?: boolean }

export interface PromptContext { chatId: string; userId?: string; /** The reply that is being replaced. */ excludeMessageId?: string }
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
export interface LoreContext { chatId: string; userId?: string; entries: readonly LoreEntry[]; messages: readonly Said[]; activationSettings?: { globalScanDepth?: number }; purpose?: string }
export interface LoreChoice { disabled: string[]; forced: string[]; mutated: Array<{ id: string; content: string }> }

export interface BackendHost {
  uuid: { v4(): Promise<string> };
  /** Runs before each reply, with the lore that was chosen and the conversation. Returning the same messages means nothing to add. */
  registerInterceptor(run: (messages: LlmMessage[], ctx: PromptContext) => Promise<LlmMessage[] | PromptResult>): void;
  /** Runs before the lorebook picks its pages. */
  registerWorldInfoInterceptor(run: (ctx: LoreContext) => Promise<LoreChoice | undefined>): void;
  onFrontendMessage(run: (msg: unknown, userId?: string) => Promise<void>): void;
  sendToFrontend(msg: unknown, userId?: string): void;
  on(event: string, run: (payload: unknown, userId?: string) => void): void;
  chat: { getMessages(chatId: string): Promise<HostMessage[]> };
  /** Null unless it is the chat that is open. */
  chats: { get(chatId: string, userId?: string): Promise<{ id: string } | null> };
  userStorage: {
    getJson<T>(path: string, options: { fallback: T; userId?: string }): Promise<T>;
    setJson(path: string, value: unknown, options?: { userId?: string }): Promise<void>;
    delete(path: string, userId?: string): Promise<void>;
  };
  /** The player's own portraits. */
  storage: { list(dir: string): Promise<string[]> };
}

export interface Size { width: number; height: number }
export interface Point { x: number; y: number }
export interface FloatWidget {
  root: HTMLElement;
  setSize(width: number, height: number): void;
  getPosition(): Point;
  moveTo(x: number, y: number): void;
  onDragEnd(run: (at: Point) => void): () => void;
  destroy(): void;
}
export interface Modal { root: HTMLElement; dismiss(): void; onDismiss(run: () => void): () => void }
export interface PickedFile { name: string; bytes: Uint8Array }
export interface WindowHost {
  ui: {
    createFloatWidget(options: Size & { initialPosition: Point; tooltip?: string }): FloatWidget;
    showModal(options: { title: string; width: number; maxHeight: number }): Modal;
  };
  /** The message box. Nothing here sends. */
  composer: { getState(): { mounted: boolean; text: string }; setText(text: string): void; focus(): void };
  uploads: { pickFile(options: { accept: string[]; maxSizeBytes: number }): Promise<PickedFile[]> };
  assets: { url(path: string): string };
  sendToBackend(msg: unknown): void;
  onBackendMessage(run: (msg: unknown) => void): () => void;
  getActiveChat(): { chatId: string | null };
  events: { on(event: "CHAT_SWITCHED" | "GENERATION_ENDED", run: () => void): () => void };
}
