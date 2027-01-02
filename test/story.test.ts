import { describe, expect, test } from "bun:test";
import { comingUp, happened, leaders, yourMark } from "../src/frontend/events";
import type { StateMsg, Ui } from "../src/frontend/ui";
import { buildView, fold } from "../src/shared/engine";
import { ALL_ON, type Switches } from "../src/shared/features";
import type { RippleView } from "../src/shared/ripples";
import type { Glimpse, Heard, Known } from "../src/shared/world";
import { msgs, reply, START } from "./fixtures";

const view = buildView(fold(msgs(START, reply({ day: 40 }))).state);
const ROAD: Known["road"] = { changed: [], arc: "", coming: [], came: [], unseen: 0 } as never;
const msg = (known: Partial<Known>, o: { off?: Array<keyof Switches>; chapter?: unknown } = {}) => ({ view, chapter: o.chapter ?? null, known: { ahead: [], events: [], seats: [], hidden: 0, road: ROAD, ...known }, settings: { ...ALL_ON, spoilers: false, ...Object.fromEntries((o.off ?? []).map((id) => [id, false])) } }) as unknown as StateMsg;
const ui = (o: Partial<Ui> = {}) => ({ open: {}, heard: "", filter: "", ...o }) as Ui;
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const inOrder = (html: string, ...words: string[]) => { const at = words.map((w) => html.indexOf(w)); expect([words, at.includes(-1), at]).toEqual([words, false, [...at].sort((a, b) => a - b)]); };
const hint = (days: number | null, h: string, title = ""): Glimpse => ({ days, hint: h, title });
const ripple = (days: number | null, t: string, size = "wave") => ({ days, text: t, size, cause: "", end: null, day: null }) as unknown as RippleView;
const word = (day: number | null, t: string, o: Partial<Heard> = {}): Heard => ({ kind: "word", arc: "First arc", day, title: "", text: t, tag: "Saw it", ...o });

describe("coming up", () => {
  const ahead = [hint(2, "mist on a lake"), hint(20, "a closed gate"), hint(null, "a long road")], road = { ...ROAD, coming: [ripple(null, "a debt", ""), ripple(5, "the hunters come", "flood"), ripple(0, "", "stir")] };
  test("the story's hints and the player's own ripples are one list, soonest first", () => {
    const html = comingUp(msg({ ahead, road }), ui());
    inOrder(html, "Something small is on its way.", "mist on a lake", "The hunters come", "a closed gate", "a long road", "A debt");
    expect(html.match(/<ol/g)).toHaveLength(1);
    expect(text(html)).toMatch(/Any time Something small.*in 2 days mist.*in 5 days The hunters come Because of what you changed · Huge.*in 3 weeks a closed gate The original story.*Then a long road.*Some day A debt/);
  });
  test("each switch leaves the other's lines, and with nothing to say it's gone", () => {
    const only = (off: Array<keyof Switches>) => text(comingUp(msg({ ahead, road }, { off }), ui()));
    expect([only(["road"]).includes("hunters"), only(["road"]).includes("mist")]).toEqual([false, true]);
    expect([only(["ahead"]).includes("hunters"), only(["ahead"]).includes("mist")]).toEqual([true, false]);
    expect([only(["ahead", "road"]), comingUp(msg({}), ui())]).toEqual(["", ""]);
  });
  test("names and hints are shown as text", () => {
    expect(comingUp(msg({ ahead: [hint(1, "<i>x</i>", "<b>y</b>")] }), ui())).toContain("<b>&lt;b&gt;y&lt;/b&gt;</b><p>&lt;i&gt;x&lt;/i&gt;</p>");
  });
});

describe("events", () => {
  const quest: Heard = { kind: "now", arc: "Second arc", day: 38, title: "The bell test", text: "Take a bell", tag: "Open", code: "#7101104" };
  const all = [quest, word(40, "a"), word(39, "b"), word(39, "c", { kind: "talk", tag: "Village talk" }), word(30, "d", { kind: "lived", title: "Done one", tag: "Closed", code: "#7101103" }), word(12, "e"), word(8, "f"), word(null, "g", { kind: "talk", tag: "News", arc: "" })];
  test("by day, newest first, with the quest under way on top and old ones folded under their arc", () => {
    const html = happened(msg({ events: all }), ui());
    inOrder(html, "The bell test", "Day 40<small>Today", "Day 39<small>Yesterday", "Day 30<small>10 days ago", 'data-fold="arc:First arc"', "Day 12", "Day 8", 'data-fold="arc:Before your story"');
    expect(html.match(/Day 39</g)).toHaveLength(1);
    expect(text(html)).toContain("First arc Days 8–12 · 2 events");
    expect(html).not.toMatch(/<details class="nlw-arc"[^>]* open/);
    expect(happened(msg({ events: all }), ui({ open: { "arc:First arc": true } }))).toContain('data-fold="arc:First arc" open');
  });
  test("days without a named arc aren't said to be before the story", () => {
    const html = happened(msg({ events: [5, 4, 3, 2, 1].map((d) => word(d, `n${d}`, { arc: "" })) }), ui());
    expect(text(html)).toContain("Earlier days Days 1–2 · 2 events");
    expect(html).not.toContain("Before your story");
  });
  test("one kind at a time, with how many there are of each", () => {
    const html = happened(msg({ events: all }), ui());
    expect(text(html)).toStartWith("All 8 Quests 2 Learned 4 News 2");
    const news = happened(msg({ events: all }), ui({ heard: "talk" }));
    expect(news.match(/nlw-item/g)).toHaveLength(2);
    expect(news).toContain('data-id="talk" aria-pressed="true"');
    expect(news).not.toContain("The bell test");
    // A kind with nothing in it has no button, and one picked elsewhere falls back to all.
    expect(happened(msg({ events: [word(40, "a")] }), ui({ heard: "gone" }))).not.toContain('data-id="talk"');
    expect(happened(msg({ events: [word(40, "a")] }), ui({ heard: "gone" }))).toContain('data-id="" aria-pressed="true"');
  });
  test("the search box comes with the sixth event", () => {
    expect([5, 6].map((n) => happened(msg({ events: all.slice(0, n) }), ui()).includes("data-filter"))).toEqual([false, true]);
    expect(happened(msg({}), ui())).toContain("No news has reached Sora yet.");
  });
});

describe("the world", () => {
  test("what changed, what came of it, and the way to what is still coming", () => {
    const html = yourMark(msg({ road: { ...ROAD, changed: [{ name: "Haku lives", day: 9 }], came: [{ ...ripple(null, "the mist sends a letter"), end: "landed", day: 14, cause: "Haku lives" }], coming: [ripple(3, "x")], unseen: 2 } as never }));
    inOrder(html, "What you changed", "Haku lives", "since Day 9", "What came of it", "The mist sends a letter", "Happened · Day 14", "2 more things have", "thing is on the way");
    expect(html).toContain('data-sec="now" data-to="ahead"');
    expect(yourMark(msg({}))).toBe("");
  });
  test("each leader by name, with the title under it, and an empty seat says why", () => {
    const html = text(leaders(msg({ seats: [{ village: "Konohagakure", who: "Third Hokage, Hiruzen Sarutobi" }, { village: "Sunagakure", who: "Nobody. The Fourth Kazekage is dead" }, { village: "Kumogakure", who: "Fourth Raikage" }] })));
    expect(html).toContain("Konohagakure Hiruzen Sarutobi Third Hokage");
    expect(html).toContain("Sunagakure Nobody The Fourth Kazekage is dead");
    expect(html).toContain("Kumogakure Fourth Raikage");
  });
});
