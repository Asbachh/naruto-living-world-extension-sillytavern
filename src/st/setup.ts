/**
 * SillyTavern settings the bot can't be played with. `check` names them, and `change` in a finding is what would put it
 * right. It only ever raises a value. Reading and writing them is settings.ts.
 */
export interface StSettings {
  /** Chat Completion, where the context slider knows the model's limit. */
  chatCompletion: boolean;
  context: number; /** Where the slider ends for this model. */ contextMax: number;
  reply: number;
  /** Lore's share of the context in percent, and its limit in tokens; 0 is none. */
  lore: number; loreCap: number;
  recursive: boolean; /** How often lore may bring in more lore; 0 is without limit. */ steps: number;
  /** The card's display rules may run. */ rules: boolean;
  /** The card's lorebook is attached. */ book: boolean;
}
export type Change = Partial<Pick<StSettings, "context" | "reply" | "lore" | "loreCap" | "recursive" | "steps" | "rules" | "book">>;
export interface Finding { id: keyof Change; name: string; now: string; /** What happens if it stays like this. */ why: string; change: Change | null; /** What the player has to do, where only they can. */ todo?: string }

const LEAST = 64_000, GOOD = 100_000, REPLY = 2_000;
/** Eight people in the war: the largest scene the bot was measured with. */
const LORE = 70_000;
const STEPS = 4;
const n = (x: number) => x.toLocaleString("en-US");

export function check(s: StSettings): Finding[] {
  const out: Finding[] = [];
  let room = s.context;
  if (s.context < LEAST) {
    const can = s.chatCompletion && s.contextMax >= LEAST;
    if (can) room = Math.min(GOOD, s.contextMax);
    out.push({ id: "context", name: "Context size", now: `${n(s.context)} tokens`, why: `The bot needs ${n(LEAST)}.`, change: can ? { context: room } : null,
      ...(can ? {} : { todo: s.chatCompletion ? `This model's limit is ${n(s.contextMax)} here. Choose a model with more, or tick Unlocked if yours has more.` : "Raise it under AI Response Configuration, as far as your model goes." }) });
  }
  if (s.reply < REPLY) out.push({ id: "reply", name: "Response length", now: `${n(s.reply)} tokens`, why: "Replies would be cut off, often inside the header.", change: { reply: REPLY } });
  if (!s.book) out.push({ id: "book", name: "Lorebook", now: "not attached", why: "Without it the AI has no arcs, people or rules.", change: { book: true } });
  if (!s.rules) out.push({ id: "rules", name: "Display rules", now: "not allowed", why: "The header would show as plain text.", change: { rules: true } });
  if (s.lore < 100 && (room * s.lore) / 100 < LORE) out.push({ id: "lore", name: "Lore's share of the context", now: `${s.lore}%`, why: "Pages about abilities and places would be dropped.", change: { lore: 100 } });
  if (s.loreCap > 0 && s.loreCap < LORE) out.push({ id: "loreCap", name: "Lore limit", now: `${n(s.loreCap)} tokens`, why: "Pages about abilities and places would be dropped.", change: { loreCap: 0 } });
  if (!s.recursive) out.push({ id: "recursive", name: "Recursive scan", now: "off", why: "Pages that other pages call for would stay away.", change: { recursive: true } });
  if (s.steps > 0 && s.steps < STEPS) out.push({ id: "steps", name: "Recursion steps", now: String(s.steps), why: "Pages that other pages call for would stay away.", change: { steps: 0 } });
  return out;
}
/** Everything the findings would change, in one go. */
export const fix = (found: readonly Finding[]): Change => Object.assign({}, ...found.map((f) => f.change));
/** The values those settings have now, to put back later. A lorebook stays attached. */
export const before = (s: StSettings, change: Change): Change => Object.fromEntries(Object.keys(change).filter((k) => k !== "book").map((k) => [k, s[k as keyof Change]]));
/** Older values that are still ours to put back: whatever the player has changed since is left alone. */
export const undo = (s: StSettings, was: Change, set: Change): Change => Object.fromEntries(Object.entries(was).filter(([k]) => s[k as keyof Change] === set[k as keyof Change]));
