import type { LoreSettings, StContext } from "./context";
import type { Change, StSettings } from "./setup";

/** Reads and changes the settings that src/st/setup.ts judges. Changes go through SillyTavern's own controls, so it stores and shows them itself. */
declare const $: (selector: string) => { val(): unknown; val(v: unknown): any; attr(name: string): string | undefined; prop(name: string, v: unknown): any; trigger(event: string): any };

const character = (st: StContext) => st.characters[Number(st.characterId)];

export function readSettings(st: StContext, lore: LoreSettings): StSettings {
  const chatCompletion = st.mainApi === "openai", who = character(st), names = st.getWorldInfoNames(), linked = who?.data?.extensions?.world;
  return {
    chatCompletion,
    context: Number(chatCompletion ? st.chatCompletionSettings.openai_max_context : $("#max_context").val()) || 0, contextMax: Number($("#openai_max_context").attr("max")) || 0,
    reply: Number(chatCompletion ? st.chatCompletionSettings.openai_max_tokens : $("#amount_gen").val()) || 0,
    lore: lore.world_info_budget, loreCap: lore.world_info_budget_cap, recursive: lore.world_info_recursive, steps: lore.world_info_max_recursion_steps,
    rules: !who?.data?.extensions?.regex_scripts?.length || !!st.extensionSettings.character_allowed_regex?.includes(who.avatar),
    // Some attach the books for all chats instead.
    book: !who?.data?.character_book?.entries?.length || (!!linked && names.includes(linked)) || !!lore.world_info?.globalSelect?.length,
  };
}

const slide = (id: string, value: number) => void $(id).val(value).trigger("input");
/** `attach` makes a lorebook the open character's own. */
export async function writeSettings(st: () => StContext, change: Change, attach: (book: string) => Promise<void>): Promise<void> {
  const chatCompletion = st().mainApi === "openai", who = character(st());
  if (change.context !== undefined && chatCompletion) slide("#openai_max_context", change.context);
  if (change.reply !== undefined) slide(chatCompletion ? "#openai_max_tokens" : "#amount_gen", change.reply);
  if (change.lore !== undefined) slide("#world_info_budget", change.lore);
  if (change.loreCap !== undefined) slide("#world_info_budget_cap", change.loreCap);
  if (change.steps !== undefined) slide("#world_info_max_recursion_steps", change.steps);
  if (change.recursive !== undefined) $("#world_info_recursive").prop("checked", change.recursive).trigger("input");
  if (change.book && who?.data?.character_book) {
    // As SillyTavern does it (importEmbeddedWorldInfo), without opening its lorebook editor. One of that name is only attached.
    const name = who.data.character_book.name || `${who.name}'s Lorebook`;
    if (!st().getWorldInfoNames().includes(name)) {
      await st().saveWorldInfo(name, st().convertCharacterBook(who.data.character_book), true);
      await st().updateWorldInfoList();
    }
    const linked = () => character(st())?.data?.extensions?.world === name;
    if (!linked()) await attach(name); // the card may name its book already
    if (!linked()) throw new Error(`SillyTavern didn't keep the link. Open the character, choose More… and then Import Card Lore.`);
  }
  if (change.rules !== undefined && who) {
    const all = st().extensionSettings, list: string[] = (all.character_allowed_regex ??= []);
    all.character_allowed_regex = change.rules ? [...new Set([...list, who.avatar])] : list.filter((x) => x !== who.avatar);
    st().saveSettingsDebounced();
    await st().reloadCurrentChat();
  }
}
