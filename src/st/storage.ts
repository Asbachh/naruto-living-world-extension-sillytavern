import { safeId } from "../backend";
import { FOLDER } from "../shared/portraits";
import type { BackendHost } from "./host";
import type { StContext } from "./context";

/**
 * Where things are kept. What belongs to one chat goes into that chat's own file, so it is copied, renamed and deleted with
 * it. Everything else is a small file on the SillyTavern server, so computer and phone share it.
 */
export const KEY = "naruto_living_world";
const PER_CHAT = /^(edits|seals)\/(.+)\.json$/;
export const fileOf = (path: string) => `naruto-living-world_${path.replace(/[^A-Za-z0-9_.-]/g, "_")}`;

const PEOPLE = "naruto-portraits", STAND_INS = "naruto-portraits-stand-ins";
/** Where SillyTavern serves a picture that is "portraits/…" in here. */
export function pictureUrl(path: string): string {
  const name = path.slice(FOLDER.length + 1), stand = name.match(/^stand-ins\/(.+)$/)?.[1];
  return `/user/images/${stand ? STAND_INS : PEOPLE}/${encodeURIComponent(stand ?? name)}`;
}

function base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let out = "";
  for (let i = 0; i < bytes.length; i += 32_768) out += String.fromCharCode(...bytes.subarray(i, i + 32_768));
  return btoa(out);
}

export interface Store extends Pick<BackendHost, "userStorage" | "storage"> { /** Look again which files there are: another device may have made some. */ forget(): void }
export function createStore(st: () => StContext, openChat: () => string | null): Store {
  const there = new Map<string, Promise<boolean>>();
  const post = async (url: string, body: unknown) => fetch(url, { method: "POST", headers: st().getRequestHeaders(), body: JSON.stringify(body) });
  const failed = (what: string, r: Response) => new Error(`SillyTavern couldn't ${what} (${r.status}). Nothing was changed.`);
  /** Asked first, because reading a file that isn't there puts an error in the browser's log each time. */
  const exists = (file: string): Promise<boolean> => {
    let known = there.get(file);
    if (!known) {
      const url = `/user/files/${file}`;
      known = post("/api/files/verify", { urls: [url] }).then(async (r) => { if (!r.ok) throw failed("look for a file", r); return !!((await r.json()) as Record<string, boolean>)[url]; });
      known.catch(() => there.delete(file));
      there.set(file, known);
    }
    return known;
  };
  /** The part of the open chat's file that is this extension's. Any other chat is out of reach. */
  const chatPart = (path: string): { get(): unknown; set(value: unknown): Promise<void> } | null => {
    const [, part, id] = path.match(PER_CHAT) ?? [];
    if (!part) return null;
    const open = openChat();
    if (!open || safeId(open) !== id) throw new Error("That chat isn't open any more.");
    const all = st().chatMetadata, kept = all[KEY] as Record<string, unknown> | undefined;
    return {
      get: () => kept?.[part],
      set(value) { all[KEY] = { ...kept, [part]: value }; return st().saveMetadata(); },
    };
  };
  return {
    forget: () => there.clear(),
    userStorage: {
      async getJson<T>(path: string, { fallback }: { fallback: T }): Promise<T> {
        const own = chatPart(path);
        if (own) return structuredClone((own.get() as T | undefined) ?? fallback);
        const file = fileOf(path);
        if (!(await exists(file))) return fallback;
        const r = await fetch(`/user/files/${file}`, { cache: "no-cache" });
        if (r.status === 404) { there.delete(file); return fallback; }
        // Anything else must not pass for "nothing there yet", or the next write would replace what is.
        if (!r.ok) throw failed("read your saves and settings", r);
        return (await r.json()) as T;
      },
      async setJson(path, value) {
        const own = chatPart(path);
        if (own) return own.set(structuredClone(value));
        const file = fileOf(path), r = await post("/api/files/upload", { name: file, data: base64(JSON.stringify(value)) });
        if (!r.ok) throw failed("store that", r);
        there.set(file, Promise.resolve(true));
      },
      async delete(path) {
        const own = chatPart(path);
        if (own) return own.set(undefined);
        const file = fileOf(path), r = await post("/api/files/delete", { path: `/user/files/${file}` });
        if (!r.ok && r.status !== 404) throw failed("delete that", r);
        there.set(file, Promise.resolve(false));
      },
    },
    storage: {
      async list(dir) {
        if (dir !== FOLDER) return [];
        // Listing a folder makes it, so ask first which there are.
        const r = await post("/api/images/folders", {}), folders = r.ok ? ((await r.json()) as string[]) : [];
        const inside = async (folder: string, as: string) => {
          if (!folders.includes(folder)) return [];
          const l = await post("/api/images/list", { folder, sortField: "name", sortOrder: "asc" });
          return l.ok ? ((await l.json()) as string[]).map((f) => `${as}/${f}`) : [];
        };
        return (await Promise.all([inside(PEOPLE, FOLDER), inside(STAND_INS, `${FOLDER}/stand-ins`)])).flat();
      },
    },
  };
}
