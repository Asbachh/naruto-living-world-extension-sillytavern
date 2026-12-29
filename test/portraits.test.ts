import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { picture, standIns } from "../src/frontend/faces";
import { address, fillShelf, openShelf, portraits, receive, refuse, shelfNote } from "../src/frontend/shelf";
import { PORTRAITS } from "../src/frontend/portraits";
import { loadPortraits } from "../src/st/portraits";
import { isPicture, mimeOf, nameOf, picturesIn } from "../src/shared/portraits";

const FILES = ["portraits/Kakashi Hatake.png", "portraits/More people/Akari Tatsushiro.webp", "portraits/Naruto_Uzumaki (Part I).JPG", "portraits/stand-ins/old man worker 12.png"];
const DISK = [...FILES, "portraits/README.md", "saves/x.json", "portraits-old/Zabuza.png"];

describe("the portraits folder", () => {
  test("is read the same however the host lists it", async () => {
    const under = (dir: string) => DISK.filter((f) => f.startsWith(`${dir}/`));
    const level = (dir: string) => [...new Set(under(dir).map((f) => { const rest = f.slice(dir.length + 1); return rest.split("/")[0]!; }))];
    const hosts: Record<string, (dir: string) => string[]> = {
      "whole paths, all at once": under,
      "every path that starts with the word": (dir) => DISK.filter((f) => f.startsWith(dir)),
      "paths from the folder, all at once": (dir) => under(dir).map((f) => f.slice(dir.length + 1)),
      "one level, bare names": level,
      "one level, whole paths, folders with a slash": (dir) => level(dir).map((n) => `${dir}/${n}${n.includes(".") ? "" : "/"}`),
      "Windows paths": (dir) => under(dir.replaceAll("\\", "/")).map((f) => f.replaceAll("/", "\\")),
    };
    for (const [how, list] of Object.entries(hosts)) expect([how, await picturesIn(async (d) => list(d))]).toEqual([how, FILES]);
    expect(await picturesIn(async () => { throw new Error("no such folder"); })).toEqual([]);
  });
  test("file names become people", () => {
    expect(FILES.map(nameOf)).toEqual(["Kakashi Hatake", "More people/Akari Tatsushiro", "Naruto Uzumaki (Part I)", "Stand-ins/old man worker 12"]);
    expect(nameOf("portraits/Kankuro\u0304.png")).toBe("Kankurō");
    expect(["a.png", "a.JPG", "a.jpeg", "a.webp", "a.avif"].map((f) => mimeOf(`portraits/${f}`))).toEqual(["image/png", "image/jpeg", "image/jpeg", "image/webp", "image/avif"]);
    expect(["portraits/../saves/x.png", "saves/x.png", "portraits/x.svg", "portraits/x.json"].filter(isPicture)).toEqual([]);
  });
});

describe("the shelf", () => {
  let asked: string[] = [];
  const open = (url?: (p: string) => string) => { asked = []; openShelf({ url, ask: (p) => asked.push(p) }); };
  beforeEach(() => open());
  test("the host serves the file where it can, and nothing is asked", () => {
    open((p) => `/ext/${p}?v=1`);
    expect([fillShelf(FILES), fillShelf([...FILES])]).toEqual([true, false]);
    expect(address(picture("Kakashi", "Part I")!)).toBe("/ext/portraits/Kakashi Hatake.png?v=1");
    expect(picture("Naruto Uzumaki", "Part I")).toBe(FILES[2]!);
    expect(standIns([{ name: "Old ferryman", about: ["an old ferryman", "old man"], unnamed: true }])("Old ferryman")).toBe(FILES[3]!);
    expect(asked).toEqual([]);
  });
  test("else the backend sends it, once", () => {
    fillShelf(FILES);
    expect([address(FILES[0]!), address(FILES[0]!), asked]).toEqual([null, null, [FILES[0]!]]);
    receive(FILES[0]!, "data:image/png;base64,AA");
    expect([address(FILES[0]!), asked.length]).toEqual(["data:image/png;base64,AA", 1]);
  });
  test("a file that won't load is asked for, and then left out", () => {
    open((p) => `/ext/${p}`);
    fillShelf(FILES);
    expect([refuse(FILES[0]!), refuse(FILES[0]!), address(FILES[0]!), refuse(FILES[0]!), asked]).toEqual([true, true, null, true, [FILES[0]!]]);
    expect(picture("Kakashi", "Part I")).toBe(FILES[0]!); // still on its way
    receive(FILES[0]!, null);
    expect(picture("Kakashi", "Part I")).toBeNull();
    expect(shelfNote()).toBe("4 pictures of your own in the naruto-portraits folder. Couldn't show Kakashi Hatake.png.");
    expect(refuse("somebody else's")).toBe(false);
  });
  test("with no folder it is empty", () => {
    expect([portraits(), shelfNote(), address("data:x")]).toEqual([{}, "No pictures of your own in the naruto-portraits folder.", "data:x"]);
  });
});

describe("the portraits that come with it", () => {
  const BASE = "http://st/scripts/extensions/third-party/x/portraits/", real = globalThis.fetch;
  const serve = (answer: () => Response | Promise<Response>) => { const asked: string[] = []; globalThis.fetch = (async (u: unknown) => { asked.push(String(u)); return answer(); }) as unknown as typeof fetch; return asked; };
  beforeEach(() => openShelf({ url: (p) => `/own/${p}`, ask() {} }));
  afterEach(() => { globalThis.fetch = real; for (const k of Object.keys(PORTRAITS)) delete PORTRAITS[k]; });
  test("are found by the list, and the player's own go over them", async () => {
    const asked = serve(() => Response.json(["Kakashi Hatake.webp", "Naruto Uzumaki (Part I).webp", "More people/Bekkō.webp", "Stand-ins/old man worker 12.webp"]));
    await loadPortraits(BASE);
    openShelf({ url: (p) => `/own/${p}`, ask() {} });
    expect(asked).toEqual([`${BASE}list.json`]);
    expect(address(picture("Naruto Uzumaki", "Part I")!)).toBe(`${BASE}Naruto%20Uzumaki%20(Part%20I).webp`);
    expect(picture("Bekkō", "Part I")).toBe(`${BASE}More%20people/Bekk%C5%8D.webp`);
    expect(standIns([{ name: "Old ferryman", about: ["an old ferryman", "old man"], unnamed: true }])("Old ferryman")).toBe(`${BASE}Stand-ins/old%20man%20worker%2012.webp`);
    expect(shelfNote()).toBe("4 portraits come with it. No pictures of your own in the naruto-portraits folder.");
    fillShelf(["portraits/Kakashi Hatake.png"]);
    expect(address(picture("Kakashi Hatake", "Part I")!)).toBe("/own/portraits/Kakashi Hatake.png");
    expect(shelfNote()).toBe("4 portraits come with it. 1 picture of your own in the naruto-portraits folder.");
  });
  test("a copy without them still plays", async () => {
    for (const answer of [() => new Response("", { status: 404 }), () => new Response("<html>"), () => Promise.reject(new Error("offline")), () => Response.json({ a: 1 })]) {
      serve(answer);
      await loadPortraits(BASE);
      expect(PORTRAITS).toEqual({});
    }
  });
  test("the list names every picture in the folder", async () => {
    const dir = `${import.meta.dir}/../portraits`, there = readdirSync(dir, { recursive: true }).map((f) => String(f).replaceAll("\\", "/")).filter((f) => isPicture(`portraits/${f}`));
    const listed = (await Bun.file(`${dir}/list.json`).json()) as string[];
    expect([...listed].sort()).toEqual(there.sort());
    expect(listed.length).toBeGreaterThan(900);
    // A name twice would hide one of the two.
    expect(new Set(listed.map((f) => nameOf(`portraits/${f}`))).size).toBe(listed.length);
  });
});
