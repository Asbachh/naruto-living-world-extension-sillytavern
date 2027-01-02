import type { Settings } from "../shared/types";
import { btn, esc } from "./html";
import type { Ui } from "./ui";

/** Pieces every tab is built from. */
export const head = (title: string, action = "") => `<h3 class="nlw-h">${esc(title)}<span class="nlw-gap"></span>${action}</h3>`;
/** A section that folds; `ui.open` remembers it. */
export const fold = (ui: Ui, id: string, title: string, inner: string, note = "", open = true) => inner && `<details class="nlw-fold" data-fold="${id}"${ui.open[id] ?? open ? " open" : ""}><summary class="nlw-h">${esc(title)}<span class="nlw-gap"></span><small>${esc(note)}</small></summary>${inner}</details>`;
export const row = (k: string, v: string) => (v ? `<div class="nlw-row"><span class="nlw-k">${esc(k)}</span><span class="nlw-v">${esc(v)}</span></div>` : "");
export const empty = (text: string) => `<p class="nlw-empty">${esc(text)}</p>`;
/** A group of rows on a sheet of paper. */
export const paper = (inner: string, cls = "") => `<div class="nlw-paper${cls && ` ${cls}`}">${inner}</div>`;
export const sentence = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
export const check = (s: Settings, k: keyof Settings, label: string, off = false, about = "") => `<label class="nlw-set"><span>${label}${about && `<small>${about}</small>`}</span><input type="checkbox" data-setting="${k}"${s[k] && !off ? " checked" : ""}${off ? " disabled" : ""}></label>`;
export function form(kind: string, title: string, inner: string, extra = "", data: Record<string, string> = {}): string {
  return `<form class="nlw-form" data-form="${kind}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("")}><b>${esc(title)}</b>${inner}<p class="nlw-bad" role="alert" hidden></p>
    <div class="nlw-acts"><button type="submit" class="nlw-btn nlw-btn--main">Save</button>${btn("cancel", "Cancel")}<span class="nlw-gap"></span>${extra}</div></form>`;
}
