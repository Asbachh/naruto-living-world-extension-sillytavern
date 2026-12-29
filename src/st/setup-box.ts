import { box } from "./frontend-host";
import type { Finding } from "./setup";

/** The note that names the settings the game can't run with. It stands on its own, since the window may be folded up. */
const CSS = `section{box-sizing:border-box;width:min(400px,calc(100vw - 16px));max-height:calc(100vh - 80px);overflow:auto;padding:12px 14px;border:2px solid #4f3418;border-radius:8px;background:#fbf4df;box-shadow:inset 0 0 0 1px #c9a24b,0 8px 26px rgba(0,0,0,.6);color:#1c140d;font:14px/1.45 Georgia,'Palatino Linotype',serif;color-scheme:light}
h2{margin:0 0 4px;color:#9e231c;font-size:17px;line-height:1.3}p{margin:0 0 8px}
ul{margin:0 0 10px;padding:0;list-style:none}li{padding:6px 0;border-top:1px solid rgba(110,74,28,.38)}li small{display:block;color:#64441d;font-size:13px}
div{display:flex;flex-wrap:wrap;gap:8px}
button{min-height:36px;padding:6px 14px;border:1px solid #784a18;border-radius:4px;background:#efe2bf;color:#1c140d;font:inherit;font-weight:700;cursor:pointer}
button.main{background:#9e231c;border-color:#5c100c;color:#fff6e8}button:focus-visible{outline:2px solid #d95328;outline-offset:1px}`;

export interface BoxText { title: string; lines?: string; found?: readonly Finding[]; buttons: Array<{ label: string; main?: boolean; run: () => void }> }
let open: HTMLElement | null = null;
export function closeBox(): void { open?.remove(); open = null; }
export function showBox({ title, lines, found = [], buttons }: BoxText): void {
  closeBox();
  const { holder, root } = box("naruto-living-world-setup", CSS), el = (tag: string, text = "") => Object.assign(document.createElement(tag), { textContent: text });
  const section = el("section"), list = el("ul"), row = el("div");
  section.setAttribute("role", "status");
  section.append(el("h2", title));
  if (lines) section.append(el("p", lines));
  for (const f of found) {
    const li = el("li"), small = el("small", f.todo ? `${f.why} ${f.todo}` : f.why);
    li.append(el("b", `${f.name}: `), f.now, small);
    list.append(li);
  }
  if (found.length) section.append(list);
  for (const b of buttons) {
    const button = Object.assign(el("button", b.label), { type: "button", className: b.main ? "main" : "" });
    button.addEventListener("click", b.run);
    row.append(button);
  }
  section.append(row);
  root.append(section);
  Object.assign(holder.style, { position: "fixed", zIndex: "2995", top: "52px", left: "50%", transform: "translateX(-50%)" });
  document.body.append(holder);
  open = holder;
}
