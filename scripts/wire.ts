import type { BunPlugin } from "bun";

/**
 * The game's files are the Lumiverse ones, letter for letter (scripts/sync.ts). These few lines are exchanged on loading, so
 * that the backend talks to SillyTavern through src/st/spindle.ts and reads trigger words as SillyTavern does.
 */
const WIRES: Record<string, Array<[string, string]>> = {
  "src/backend.ts": [
    ["declare const spindle: SpindleAPI;", 'import { spindle } from "./st/spindle";'],
    ['from "./shared/pages";', 'from "./st/pages";'],
  ],
  // On Lumiverse the old version was another extension. Here this one takes its place, and its saves are already there.
  "src/frontend/tabs/settings.ts": [['${msg.saves.length ? "" : first}', ""]],
};
export const wire: BunPlugin = {
  name: "wire",
  setup(build) {
    for (const [file, changes] of Object.entries(WIRES)) build.onLoad({ filter: new RegExp(`[\\\\/]${file.replaceAll(".", "\\.").replaceAll("/", "[\\\\/]")}$`) }, async ({ path }) => {
      let contents = await Bun.file(path).text();
      for (const [old, now] of changes) {
        if (contents.split(old).length !== 2) throw new Error(`${file} no longer has this once. Look at scripts/wire.ts:\n${old}`);
        contents = contents.replace(old, () => now);
      }
      return { contents, loader: "ts" };
    });
  },
};
