import { describe, expect, test } from "bun:test";
import type { LoreEntry } from "../src/st/host";
import { scanOf } from "../src/st/scan";
import { reply, START } from "../test/fixtures";

const entry = (key: string | string[], o: Partial<LoreEntry> = {}): LoreEntry => ({
  id: "b.1", comment: "x", content: "", disabled: false, constant: false, key: [key].flat(), keysecondary: [], selective: false, selective_logic: 0, case_sensitive: false, whole_words: true,
  use_probability: false, probability: 100, cooldown: 0, delay_until_recursion: false, scan_depth: null, ...o,
});
const chat = (...t: string[]) => scanOf(t.map((content, i) => ({ content, is_user: i % 2 === 0 })));

describe("trigger words, as SillyTavern reads them", () => {
  test("plain keys: letter case, whole words, and phrases anywhere", () => {
    const on = (key: string, text: string, o = {}) => chat(text).wakes(entry(key, o));
    expect([on("sun", "The SUN."), on("sun", "sunny"), on("sun", "sunny", { whole_words: false }), on("two suns", "two sunsets"), on("SUN", "the sun", { case_sensitive: true })]).toEqual([true, false, true, true, false]);
    // Not a pattern, so its signs mean themselves.
    expect([on("s.n", "sun"), on("s.n", "an s.n here"), on("(broken", "anything"), on(" sun ", "sun"), on("", "sun"), on("  ", "sun")]).toEqual([false, true, false, true, false, false]);
    // An accented letter is no part of a word to SillyTavern.
    expect(on("Ch", "Chūnin")).toBe(true);
  });
  test("keys in slashes are patterns with their own flags", () => {
    const on = (key: string, text: string, o = {}) => chat(text).wakes(entry(key, o));
    expect([on("/s.n/", "sun"), on("/s.n/", "SUN"), on("/s.n/i", "SUN", { case_sensitive: true }), on("/a\\/b/", "a/b")]).toEqual([true, false, true, true]);
    // One that can't be read is plain text.
    expect([on("/(broken/", "(broken"), on("/(broken/", "see /(broken/ here"), on("/a/b/", "a"), on("/a/b/", "x /a/b/ y")]).toEqual([false, true, false, true]);
    // A pattern that remembers where it stopped would miss every second time.
    const e = entry("/sun/gi"), s = chat("sun");
    expect([s.wakes(e), s.wakes(e), s.wakes(entry("/sun/y")), s.wakes(entry("/un/y"))]).toEqual([true, true, true, true]);
  });
  test("one text, newest first, with a mark before each message", () => {
    const s = chat("  oldest ", "middle", "newest");
    expect(s.wakes(entry("/^\\x01newest\\n\\x01middle\\n\\x01oldest$/"))).toBe(true);
    expect([0, 1, 2, 3, 99, null].map((d) => s.wakes(entry("/middle/"), d))).toEqual([false, false, true, true, true, true]);
    expect([1, 2].map((d) => s.wakes(entry("/^\\x01newest$/"), d))).toEqual([true, false]);
  });
  test("names stand in front only when the player's settings say so", () => {
    const on = (name?: string) => scanOf([{ content: "hello", is_user: false, ...(name === undefined ? {} : { name }) }]).wakes(entry("Kakashi"));
    expect([on(), on("Kakashi")]).toEqual([false, true]);
  });
  test("second keys: any, not all, none, all", () => {
    const on = (selective_logic: number, text: string, o = {}) => chat(text).wakes(entry("sun", { selective: true, keysecondary: ["moon", "star"], selective_logic, ...o }));
    expect([0, 1, 2, 3].map((l) => ["sun", "sun moon", "SUN moon star", "moon star"].map((t) => on(l, t)))).toEqual([[false, true, true, false], [true, true, false, false], [true, false, false, false], [false, false, true, false]]);
    expect([on(0, "sun", { selective: false }), on(0, "sun", { keysecondary: [] })]).toEqual([true, true]);
  });
});

/** `NARUTO_CARD=<the card> KIT=<the kit's tools folder> bun test test/scan.test.ts` holds this against the kit's own SillyTavern simulator. PART=2/6 does a sixth. */
const { NARUTO_CARD: card, KIT: kit, PART: share = "0/1" } = process.env;
test.skipIf(!card || !kit)("the same pages as the kit's simulator, scene by scene", () => {
  const C = require(`${kit}/lw_core.js`), world = C.load(card), [part, of] = share.split("/").map(Number) as [number, number];
  const plain = world.entries.filter((e: any) => !e.constant && !e.late && !e.group && e.prob >= 100);
  const mine = plain.map((e: any) => [e, entry(e.keys, { keysecondary: e.sec, selective: e.selective, selective_logic: e.logic, case_sensitive: !!e.cs, whole_words: e.ww !== false })] as const);
  const CHAPTER = [5, 60, 120, 150, 200, 241, 250, 290, 320, 350, 375, 395, 420, 460, 500, 530, 600, 650, 690, 702];
  const CAST = ["Sora alone", "Naruto Uzumaki, Sasuke Uchiha, Sakura Haruno, Kakashi Hatake", "Shikamaru Nara, Ino Yamanaka, Chōji Akimichi", "Gaara, Temari, Kankurō, Baki", "Itachi Uchiha, Kisame Hoshigaki, Jiraiya, Orochimaru", "Sai, Yamato, Karin, Suigetsu, Jūgo", "Obito Uchiha, Might Guy, Tsunade, Shizune"];
  const at = (arc: number, who: string, token = `NS-ARC-${String(arc).padStart(2, "0")}`) => reply({}, [], "Wind moves the grass. Iruka waves.").replace("Chapter 4", `Chapter ${CHAPTER[arc - 1]}`).replace("Kakashi Hatake, Sakura Haruno at the posts", who).replace("LW_CURRENT: NS-ARC-01", token && `LW_CURRENT: ${token}`);
  const scenes: string[][] = [["."], ["hi"], [START], [START, "Rain."]];
  for (let arc = 1; arc <= 20; arc++) for (const [i, who] of CAST.entries()) {
    const here = at(arc, who), next = CAST[(i + 1) % CAST.length]!, bad = at(arc, who, `ARC ${arc}`), none = at(arc, who, "");
    scenes.push(["go", here, "I nod."], ["go", here, "  How do I get to the Academy?\n"], ["go", bad, "ok"], ["go", none, "ok"], ["go", here, "ok", "The street is quiet. Naruto waves.", "I wave back."],
      [START, at(1, next), "on", here, "on", at(arc, next), "We talk about Itachi and the Akatsuki."], [START, here, "on", at(Math.min(20, arc + 1), next), "Kakashi is Hokage?"], ["go", here.replaceAll("\n", "\r\n"), "(OOC: who is Itachi?)"]);
  }
  let compared = 0, woke = 0;
  for (const [i, said] of scenes.entries()) {
    if (i % of !== part) continue;
    const names = i % 3 > 0, messages = said.map((text, k) => ({ name: names ? (k % 2 ? "Naruto RPG" : "Tester") : "", text: text.trim(), user: k % 2 === 0 }));
    const { on } = C.simST(world, messages, { recursion: false, chance: false, scripts: [] });
    const s = scanOf(said.map((content, k) => ({ content, is_user: k % 2 === 0, ...(names ? { name: k % 2 ? "Naruto RPG" : "Tester" } : {}) })));
    for (const [e, m] of mine) {
      const got = s.wakes(m, e.depth ?? 12), want = on.has(e);
      if (got !== want) throw new Error(`Scene ${i}, "${e.title}": ${got} instead of ${want}\n${said.join("\n---\n").slice(-900)}`);
      if (got) woke++;
    }
    compared++;
  }
  console.log(`part ${share}: ${compared} of ${scenes.length} scenes, ${mine.length} of ${world.entries.length} pages, ${woke} woken`);
  expect(woke).toBeGreaterThan(compared);
}, 600_000);
