import { isNarutoCard, isNarutoText } from "../shared/parse";
import type { StCharacter } from "./context";

/** The Naruto card, whatever its version, and a renamed one by the pages it opens with. index.js goes by the same signs. */
export function isOurCard(card: StCharacter | undefined): boolean {
  if (!card) return false;
  const { first_mes, alternate_greetings } = card.data ?? card;
  return isNarutoCard(card.name) || [first_mes, ...(alternate_greetings ?? [])].some((t) => !!t && isNarutoText(t));
}
