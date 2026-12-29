import type { LoreEntry, Said } from "./host";

/**
 * Whether a page's trigger words are in the chat, by SillyTavern's own rules (world-info.js: WorldInfoBuffer.get, matchKeys
 * and matchSecondaryKeys). It joins the messages into one text, newest first, with a mark before each, and the card's keys
 * count on that mark. A key in slashes is a pattern; any other is plain text, also one in slashes that can't be read.
 */
const MARK = "\x01";
const MAX_DEPTH = 1000;

const compiled = new Map<string, RegExp | null>();
function pattern(key: string): RegExp | null {
  let re = compiled.get(key);
  if (re === undefined) {
    const [, body, flags] = key.match(/^\/([\w\W]+?)\/([gimsuy]*)$/) ?? [];
    try { re = body && !/(^|[^\\])\//.test(body) ? new RegExp(body.replace("\\/", "/"), flags!.replace(/[gy]/g, "")) : null; } catch { re = null; }
    compiled.set(key, re);
  }
  return re;
}
const escape = (s: string) => s.replace(/[/\-\\^$*+?.()|[\]{}]/g, "\\$&");
const words = new Map<string, RegExp>();
function word(key: string): RegExp {
  let re = words.get(key);
  if (!re) words.set(key, (re = new RegExp(`(?:^|\\W)(${escape(key)})(?:$|\\W)`)));
  return re;
}

export interface Scan { /** `depth` is how many messages back the page looks; null is all of them. */ wakes(e: LoreEntry, depth?: number | null): boolean }
export function scanOf(said: readonly Said[]): Scan {
  const newest = [...said].reverse().map((m) => (m.name === undefined ? m.content : `${m.name}: ${m.content}`).trim());
  const texts = new Map<number, { text: string; low: string }>();
  const at = (depth: number | null) => {
    const n = Math.min(newest.length, depth ?? MAX_DEPTH, MAX_DEPTH);
    let t = texts.get(n);
    if (!t) { const text = MARK + newest.slice(0, n).join(`\n${MARK}`); texts.set(n, (t = { text, low: text.toLowerCase() })); }
    return t;
  };
  return {
    wakes(e, depth = null) {
      const { text, low } = depth !== null && depth <= 0 ? { text: "", low: "" } : at(depth);
      const hit = (raw: string) => {
        const key = raw.trim();
        if (!key) return false;
        const re = pattern(key);
        if (re) return re.test(text);
        const hay = e.case_sensitive ? text : low, needle = e.case_sensitive ? key : key.toLowerCase();
        return e.whole_words && !/\s/.test(needle) ? word(needle).test(hay) : hay.includes(needle);
      };
      if (!e.key.some(hit)) return false;
      if (!e.selective || !e.keysecondary.length) return true;
      switch (e.selective_logic) {
        case 1: return !e.keysecondary.every(hit); // NOT ALL
        case 2: return !e.keysecondary.some(hit); // NOT ANY
        case 3: return e.keysecondary.every(hit); // AND ALL
        default: return e.keysecondary.some(hit); // AND ANY
      }
    },
  };
}
