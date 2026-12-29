/** Bundles the game into dist/game.js, with the map paintings inside it, and puts what SillyTavern needs into install/. `bun scripts/build.ts` */
import type { BunPlugin } from "bun";

const pictures: BunPlugin = {
  name: "pictures",
  setup(build) {
    build.onLoad({ filter: /\.(webp|avif)$/ }, async ({ path }) => ({ loader: "js", contents: `export default "data:image/${path.split(".").pop()};base64,${Buffer.from(await Bun.file(path).arrayBuffer()).toString("base64")}"` }));
  },
};
const { version } = await Bun.file("package.json").json(), manifest = await Bun.file("manifest.json").json();
if (manifest.version !== version) throw new Error(`package.json says ${version}, manifest.json ${manifest.version}`);
const r = await Bun.build({ entrypoints: ["src/st/main.ts"], outdir: "dist", naming: "game.js", target: "browser", format: "esm", plugins: [pictures] });
if (!r.success) throw new AggregateError(r.logs, "It did not build");
for (const f of ["index.js", "manifest.json", "README.md", "dist/game.js"]) await Bun.write(`install/naruto-living-world-extension-sillytavern/${f}`, Bun.file(f));
for (const o of r.outputs) console.log(o.path.split(/[\\/]/).pop(), Math.round(o.size / 1024), "KB");
