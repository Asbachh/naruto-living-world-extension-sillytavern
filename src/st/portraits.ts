import { PORTRAITS } from "../frontend/portraits";
import { FOLDER, isPicture, nameOf } from "../shared/portraits";

/** Where they are, next to dist/game.js. */
const HERE = new URL("../portraits/", import.meta.url).href;

/**
 * Finds the portraits that come with the extension. SillyTavern can't list an extension's folder, so the build writes
 * portraits/list.json. Without it the window works as well, with ninja in shadow.
 */
export async function loadPortraits(folder = HERE): Promise<void> {
  const list: unknown = await fetch(`${folder}list.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!Array.isArray(list)) return;
  for (const file of list) {
    const path = `${FOLDER}/${file}`;
    if (isPicture(path)) PORTRAITS[nameOf(path)] = folder + String(file).split("/").map(encodeURIComponent).join("/");
  }
}
