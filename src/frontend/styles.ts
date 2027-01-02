/**
 * Storm look, taken from the card's own display scripts: black lacquer and
 * gold rails, parchment pages, vermilion ink seals, Georgia type.
 */
import { FRAME } from "./styles/frame";
import { STATUS } from "./styles/status";
import { SHEET } from "./styles/sheet";
import { JUTSU } from "./styles/jutsu";
import { MAP } from "./styles/map";
import { STORY } from "./styles/story";
import { EVENTS } from "./styles/events";
import { PEOPLE } from "./styles/people";
import { FORMS } from "./styles/forms";

/** In this order: a later area may refine an earlier one. */
export const STYLES = [FRAME, STATUS, SHEET, JUTSU, MAP, STORY, PEOPLE, EVENTS, FORMS].join("\n");
