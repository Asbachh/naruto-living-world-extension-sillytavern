import type { BackendToFrontend } from "../shared/protocol";
import type { Region } from "../shared/types";
import type { Clash } from "./clash";
import type { MapUi } from "./map";

/** What the window is showing: the last state from the backend, and everything the player has opened, picked or typed. */
export type StateMsg = Extract<BackendToFrontend, { type: "nlw:state" }>;
export const TABS = ["status", "sheet", "jutsu", "people", "map", "story", "settings"] as const;
export type Tab = (typeof TABS)[number];

export const SIZES = ["small", "medium", "large"] as const;
export type Size = (typeof SIZES)[number];
export const SORTS = ["Rank", "Name", "Cost", "Casts left"] as const;

export interface Ui {
  tab: Tab;
  /** The section open in each tab. One that isn't there any more falls back to the first. */
  sec: Partial<Record<Tab, string>>;
  filter: string;
  /** The kind of event the list is narrowed to. Empty for all. */
  heard: string;
  sort: (typeof SORTS)[number];
  /** Only jutsu that can be cast right now. */
  ready: boolean;
  /** Folding sections and cards the player has opened or closed, by id. */
  open: Record<string, boolean>;
  size: Size;
  /** Body part whose wounds show beside the figure. */
  part: Region | null;
  /** The person whose banner is open. Undefined until one is picked, null once it is closed. */
  who?: string | null;
  /** The databook page that is open, by name, and the village the list is narrowed to. */
  person: string | null;
  /** Where that page was opened from, for Back. */
  from: { tab: Tab; sec: string } | null;
  /** Whose entry in the Bingo Book is open. */
  poster: string | null;
  /** The seal just broken, until its slip has opened. "chapter" and its number for the ways into a chapter. */
  seal?: { name: string; slip: number } | null;
  village: string;
  /** The edit just accepted, for the Undo on its notice. */
  undo: string | null;
  /** Open form: "vitals", "stats", "import", "jutsu:new" or "jutsu:<key>". */
  editing: string | null;
  /** The enemy technique picked under "Compare techniques". Null follows the combat panel. */
  clash: Clash | null;
  notice: string;
  /** Save waiting for a second click before it is deleted. */
  confirming: string | null;
  map: MapUi;
}
