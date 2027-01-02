/**
 * Brings over the game itself from a folder with Shinobi Chronicle for Lumiverse: src/ (all but src/st/) and test/, just as
 * they are there. `bun run sync <folder>`, then test and build. What is fixed or added there never has to be written twice.
 * It also makes src/st/pages.ts: Smart pages, but with trigger words read the way SillyTavern reads them.
 */
import { mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";

/** Checks how Lumiverse is told about the portraits, which are kept another way here. */
const LEFT_OUT = new Set(["test/portraits.test.ts"]);
const from = resolve(process.argv[2] ?? "../naruto-living-world-extension");
const git = (dir: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", "-C", dir, ...args]);
  if (r.exitCode) throw new Error(`git ${args.join(" ")} in ${dir}: ${r.stderr}`);
  return r.stdout.toString();
};
const listed = (dir: string) => git(dir, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "src", "test").split("\0").filter(Boolean);
if ((await Bun.file(`${from}/package.json`).json().catch(() => ({}))).name !== "shinobi-chronicle") throw new Error(`${from} isn't Shinobi Chronicle for Lumiverse. Give its folder: bun run sync <folder>`);
if (git(from, "status", "--porcelain", "src", "test").trim()) throw new Error(`There are changes in ${from} that aren't committed. Commit them first, so that it's clear what was brought over.`);

const wanted = listed(from).filter((f) => !LEFT_OUT.has(f)), lf = (s: string) => s.replaceAll("\r\n", "\n");

/** Each passage has to be there exactly once. If one has changed, this stops before anything is written. */
function swap(text: string, changes: Array<[string, string]>): string {
  for (const [old, now] of changes) {
    if (text.split(old).length !== 2) throw new Error(`src/shared/pages.ts has changed where it meets SillyTavern. Look at this passage and at the list in scripts/sync.ts:\n${old}`);
    text = text.replace(old, () => now);
  }
  return text;
}
/** From one passage up to another, which stays. */
function cut(text: string, first: string, until: string): [string, string] {
  const a = text.indexOf(first), b = text.indexOf(until, a);
  if (a < 0 || b < 0) throw new Error(`src/shared/pages.ts no longer has "${a < 0 ? first : until}". Look at the list in scripts/sync.ts.`);
  return [text.slice(a, b), ""];
}
const shared = lf(await Bun.file(`${from}/src/shared/pages.ts`).text());
const pages = `// Made by scripts/sync.ts out of ../shared/pages.ts. Change it there, not here.\n${swap(shared, [
  ['from "./parse";', 'from "../shared/parse";'],
  ['from "./world";', 'from "../shared/world";\nimport type { LoreEntry as Entry, Said } from "./host";\nimport { scanOf } from "./scan";'],
  cut(shared, "export interface Entry {", "export interface Choice {"),
  cut(shared, "/** What the host leaves out when it looks for trigger words. */", "/* ---------- a header that broke ---------- */"),
  ["const texts = messages.map((m) => unhidden(m.content)), newest = messages.at(-1)!;", "const newest = messages.at(-1)!, chat = scanOf(messages);"],
  ["const fixed = broken ? texts.map((t, i) => (i === at ? unhidden(mend(tidy(messages[i]!.content), head.raw, token)) : t)) : texts;", "const mended = broken ? messages.map((m, i) => (i === at ? { ...m, content: mend(tidy(m.content), head.raw, token) } : m)) : messages, fixed = broken ? scanOf(mended) : chat;"],
  ["const now = fixed.slice(at), silent", "const now = scanOf(mended.slice(at)), silent"],
  ['(broken || silent) ? [unhidden(broken ? mend(head.raw, head.raw, token) : head.raw), newest.is_user ? texts.at(-1)! : ""] : null;', "(broken || silent) ? scanOf([{ ...messages[at]!, content: broken ? mend(head.raw, head.raw, token) : head.raw }, ...(newest.is_user ? [newest] : [])]) : null;"],
  ["deep = e.scan_depth ?? depth, seen = (all: string[]) => wakes(e, deep === null ? all : deep > 0 ? all.slice(-deep) : []);", "deep = e.scan_depth ?? depth;"],
  ["const loads = seen(texts), should = broken ? seen(fixed) : loads;", "const loads = chat.wakes(e, deep), should = broken ? fixed.wakes(e, deep) : loads;"],
  ["(person && !wakes(e, now))", "(person && !now.wakes(e))"],
  ["(person ? wakes(e, now) : should || wakes(e, restored));", "(person ? now.wakes(e) : should || restored.wakes(e));"],
])}`;

for (const f of listed(".")) if (!f.startsWith("src/st/") && !wanted.includes(f)) await rm(f, { force: true });
for (const f of wanted) { await mkdir(dirname(f), { recursive: true }); await Bun.write(f, Bun.file(`${from}/${f}`)); }
await Bun.write("src/st/pages.ts", pages);
const { version } = await Bun.file(`${from}/package.json`).json(), commit = git(from, "rev-parse", "HEAD").trim();
await Bun.write("synced.json", `${JSON.stringify({ from: "https://github.com/Asbachh/Naruto-Living-World-Extension-Rework", version, commit }, null, 2)}\n`);
console.log(`${wanted.length} files of ${version} (${commit.slice(0, 7)}) brought over.`);
