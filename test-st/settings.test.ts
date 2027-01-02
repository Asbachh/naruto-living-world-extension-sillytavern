import { expect, test } from "bun:test";
import { renderSettings } from "../src/frontend/tabs/settings";

test("a new player isn't told to fetch saves from the old version, which is this one", () => {
  const html = renderSettings({ saves: [], chatId: "c" } as any, { open: {} } as any, "saves");
  expect(html).toContain("No saves yet.");
  expect(html).not.toContain("Coming from");
});
