import type { SpindleAPI } from "lumiverse-spindle-types";
import type { HostMessage, LlmMessage, LoreChoice, LoreContext, PromptContext, PromptResult } from "./host";
import type { Store } from "./storage";

/**
 * Lumiverse's backend calls, answered by SillyTavern. src/backend.ts is written for them and signs up with them as soon as
 * it is loaded (scripts/wire.ts gives it this object). backend-host.ts puts in what only it knows, before anything is asked.
 */
export const signedUp: {
  addNote?: (messages: LlmMessage[], ctx: PromptContext) => Promise<LlmMessage[] | PromptResult>;
  chooseLore?: (ctx: LoreContext) => Promise<LoreChoice | undefined>;
  front?: (msg: unknown) => Promise<void>;
  events: Map<string, (payload: unknown) => void>;
} = { events: new Map() };

export interface Answers extends Pick<Store, "userStorage"> {
  uuid(): string;
  toWindow(msg: unknown): void;
  messages(): HostMessage[];
  /** Null unless it is the chat that is open. */
  chat(id: string): { id: string } | null;
  portraits(dir: string): Promise<string[]>;
  /** The address of the persona's picture, or null. */
  persona(): string | null;
}
let answers: Answers;
export const answerWith = (a: Answers) => void (answers = a);

const calls = {
  host: { capabilities: { "uuid-v1": 1 } },
  // SillyTavern has the one kind. An id only has to be one of a kind here: nothing is sorted by it.
  uuid: { v4: async () => answers.uuid(), v7: async () => answers.uuid() },
  registerInterceptor: (run: typeof signedUp.addNote) => void (signedUp.addNote = run),
  registerWorldInfoInterceptor: (run: typeof signedUp.chooseLore) => void (signedUp.chooseLore = run),
  onFrontendMessage: (run: typeof signedUp.front) => void (signedUp.front = run),
  sendToFrontend: (msg: unknown) => answers.toWindow(msg),
  on: (event: string, run: (payload: unknown) => void) => void signedUp.events.set(event, run),
  // In SillyTavern an extension may do all this once it is installed.
  permissions: { has: () => true, onChanged() {} },
  chat: { getMessages: async () => answers.messages() },
  chats: { get: async (id: string) => answers.chat(id) },
  userStorage: {
    getJson: <T>(path: string, options: { fallback: T }) => answers.userStorage.getJson(path, options),
    setJson: (path: string, value: unknown) => answers.userStorage.setJson(path, value),
    delete: (path: string) => answers.userStorage.delete(path),
  },
  // Pictures are shown from their address, so one that doesn't load is simply not there.
  storage: { list: (dir: string) => answers.portraits(dir), readBinary: async () => { throw new Error("no such picture"); } },
  personas: { getActive: async () => ({ image_id: answers.persona() }) },
  images: { get: async (url: string) => ({ url, mime_type: "image/png" }) },
};
export const spindle = calls as unknown as SpindleAPI;
