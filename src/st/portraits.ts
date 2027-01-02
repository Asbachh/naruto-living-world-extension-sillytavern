import { FOLDER, isPicture, nameOf } from "../shared/portraits";
import type { StContext } from "./context";

/** Where the ones that come with it are, next to dist/game.js. */
const HERE = new URL("../portraits/", import.meta.url).href;
/** The player's own, among their SillyTavern images, which has no folders inside folders. */
const PEOPLE = "naruto-portraits", STAND_INS = "naruto-portraits-stand-ins";
const encoded = (path: string) => path.split("/").map(encodeURIComponent).join("/");

export interface Portraits { /** As "portraits/…", the way the game calls them. */ list(dir: string): Promise<string[]>; url(path: string): string }
/**
 * The portraits that come with the extension, and over them the player's own. SillyTavern can't list an extension's folder,
 * so the build writes portraits/list.json. Without either the window works as well, with ninja in shadow.
 */
export function createPortraits(st: () => StContext, here = HERE): Portraits {
  const own = new Map<string, string>();
  let bundled: Promise<string[]> | null = null;
  const withIt = async () => {
    const list: unknown = await fetch(`${here}list.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    return Array.isArray(list) ? list.map((f) => `${FOLDER}/${f}`).filter(isPicture) : [];
  };
  const post = (url: string, body: unknown): Promise<string[]> =>
    fetch(url, { method: "POST", headers: st().getRequestHeaders(), body: JSON.stringify(body) }).then((r) => (r.ok ? (r.json() as Promise<string[]>) : [])).catch(() => []);
  /** Whose picture it is, whichever folder it is in. Background faces have names of their own. */
  const key = (path: string) => { const name = nameOf(path); return name.startsWith("Stand-ins/") ? name : name.slice(name.lastIndexOf("/") + 1); };
  return {
    async list(dir) {
      if (dir !== FOLDER) return [];
      const came = await (bundled ??= withIt()), folders = await post("/api/images/folders", {});
      own.clear();
      for (const [folder, as] of [[PEOPLE, FOLDER], [STAND_INS, `${FOLDER}/stand-ins`]] as const) {
        // Listing a folder makes it, so only those that are there.
        if (folders.includes(folder)) for (const f of await post("/api/images/list", { folder, sortField: "name", sortOrder: "asc" })) if (isPicture(`${as}/${f}`)) own.set(`${as}/${f}`, `/user/images/${folder}/${encodeURIComponent(f)}`);
      }
      const taken = new Set([...own.keys()].map(key));
      return [...came.filter((f) => !taken.has(key(f))), ...own.keys()];
    },
    url: (path) => own.get(path) ?? here + encoded(path.slice(FOLDER.length + 1)),
  };
}
