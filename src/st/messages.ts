import type { HostMessage } from "./host";

/** A message as SillyTavern keeps it. */
export interface StMessage {
  name?: string; mes?: string; is_user?: boolean; /** Hidden from the AI, or written by SillyTavern itself. */ is_system?: boolean;
  send_date?: string | number; swipe_id?: number; swipes?: string[]; swipe_info?: Array<{ send_date?: string | number } | null>;
  extra?: { type?: string; tool_invocations?: unknown } & Record<string, unknown>;
}
/** Written with /sys: the player's words, whoever says them. */
const NARRATOR = "narrator";
/** SillyTavern's own notes and help pages have a type. A reply the player has hidden to save room has none, and still happened. */
const inStory = (m: StMessage) => !m.extra?.tool_invocations && (!m.extra?.type || m.extra.type === NARRATOR || !m.is_system && m.extra.type !== "comment");
export const byPlayer = (m: StMessage) => !!m.is_user || m.extra?.type === NARRATOR;

/**
 * The story so far. SillyTavern's messages have no ids, so each goes by the date of its first version, which stays the same
 * when others are deleted or the reply is swiped. Dates that occur twice, as in imported chats, are counted.
 */
export function readChat(chat: readonly StMessage[]): HostMessage[] {
  const seen = new Map<string, number>(), out: HostMessage[] = [];
  chat.forEach((m, i) => {
    if (!m || !inStory(m)) return;
    const date = String(m.swipe_info?.[0]?.send_date ?? m.send_date ?? ""), n = (seen.get(date) ?? 0) + 1, at = m.swipe_id ?? 0;
    seen.set(date, n);
    out.push({
      id: n > 1 ? `${date}#${n}` : date || "undated", index_in_chat: i, content: m.mes ?? "", is_user: byPlayer(m), swipe_id: at,
      swipe_dates: (m.swipes?.length ? m.swipes : [""]).map((_, k) => (k === at ? m.send_date : m.swipe_info?.[k]?.send_date) ?? ""),
    });
  });
  return out;
}
