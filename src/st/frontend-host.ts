import type { FloatWidget, Modal, PickedFile, Point, WindowHost } from "./host";
import { pictureUrl } from "./storage";

/**
 * The window in SillyTavern. It and its dialogs stand in shadow roots, so neither SillyTavern's styles nor a theme's reach
 * them, and this extension's reach nothing else.
 */
const EDGE = 8;
/** Below SillyTavern's own panels (3000), so an opened one covers the window. */
const LAYER = "2990";
/** The parts of the window it can be dragged by. */
const HANDLE = ".nlw-hud,.nlw-pill";
const DRAG_AFTER = 5;

/** SillyTavern swipes on arrow keys and stops a reply on Escape unless one of its own boxes has the focus. */
const keepKeys = (el: HTMLElement) => { for (const type of ["keydown", "keyup", "keypress"]) el.addEventListener(type, (e) => e.stopPropagation()); };

export function box(id: string, css: string): { holder: HTMLElement; root: HTMLElement } {
  const holder = document.createElement("div"), root = document.createElement("div"), style = document.createElement("style");
  holder.id = id;
  style.textContent = css;
  holder.attachShadow({ mode: "open" }).append(style, root);
  keepKeys(holder);
  return { holder, root };
}

function createFloatWidget({ width, height, initialPosition, tooltip }: Parameters<WindowHost["ui"]["createFloatWidget"]>[0]): FloatWidget {
  const { holder, root } = box("naruto-living-world", `${HANDLE}{touch-action:none;-webkit-user-select:none;user-select:none}`);
  let size = { width, height }, at: Point = initialPosition;
  const ends = new Set<(at: Point) => void>();
  const place = () => Object.assign(holder.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${size.width}px`, height: `${size.height}px` });
  Object.assign(holder.style, { position: "fixed", zIndex: LAYER, margin: "0" });
  root.style.height = "100%";
  if (tooltip) holder.setAttribute("aria-label", tooltip);
  holder.setAttribute("role", "region");
  place();

  let from: { id: number; x: number; y: number; at: Point; moved: boolean } | null = null;
  const inside = (e: Event, what: string) => e.composedPath().some((el) => el instanceof Element && el.matches(what));
  const down = (e: PointerEvent) => {
    if (from || e.defaultPrevented || e.button !== 0 || !inside(e, HANDLE) || inside(e, "input,select,textarea")) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, at, moved: false };
  };
  const move = (e: PointerEvent) => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!from.moved && Math.hypot(dx, dy) < DRAG_AFTER) return;
    from.moved = true;
    const fit = (v: number, room: number) => Math.max(EDGE, Math.min(v, room - EDGE));
    at = { x: fit(from.at.x + dx, window.innerWidth - size.width), y: fit(from.at.y + dy, window.innerHeight - size.height) };
    place();
  };
  const up = (e: PointerEvent) => {
    if (!from || e.pointerId !== from.id) return;
    const { moved } = from;
    from = null;
    if (!moved) return;
    // The button under the finger was only the handle.
    const stop = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
    holder.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => holder.removeEventListener("click", stop, { capture: true }), 0);
    for (const run of ends) run(at);
  };
  holder.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  document.body.append(holder);
  return {
    root,
    setSize(w, h) { size = { width: w, height: h }; place(); },
    getPosition: () => ({ ...at }),
    moveTo(x, y) { at = { x, y }; place(); },
    onDragEnd(run) { ends.add(run); return () => void ends.delete(run); },
    destroy() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      holder.remove();
    },
  };
}

const MODAL = `dialog{box-sizing:border-box;max-width:calc(100vw - 16px);padding:0;overflow:auto;border:2px solid #4f3418;border-radius:8px;background:#120d08;color:#faf1d6;font:14px/1.45 Georgia,'Palatino Linotype',serif}
dialog::backdrop{background:rgba(0,0,0,.6)}
header{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid #c9a24b;background:#1f160f;color:#f7cf60;font-size:16px;font-weight:700}
header button{width:34px;height:34px;border:1px solid #8a7846;border-radius:4px;background:#160f09;color:#f0cf72;font-size:15px;cursor:pointer}
header button:focus-visible{outline:2px solid #d95328}
main{padding:10px}`;
function showModal({ title, width, maxHeight }: Parameters<WindowHost["ui"]["showModal"]>[0]): Modal {
  const { holder, root } = box("naruto-living-world-dialog", MODAL);
  const dialog = document.createElement("dialog"), head = document.createElement("header"), name = document.createElement("span"), shut = document.createElement("button"), main = document.createElement("main");
  Object.assign(dialog.style, { width: `${width}px`, maxHeight: `${maxHeight}px` });
  dialog.setAttribute("aria-label", title);
  name.textContent = title;
  Object.assign(shut, { type: "button", textContent: "✕" }).setAttribute("aria-label", "Close");
  head.append(name, shut);
  dialog.append(head, main);
  root.append(dialog);
  const runs = new Set<() => void>();
  let open = true;
  const dismiss = () => {
    if (!open) return;
    open = false;
    for (const run of runs) run();
    dialog.close();
    holder.remove();
  };
  shut.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); dismiss(); });
  document.body.append(holder);
  dialog.showModal();
  return { root: main, dismiss, onDismiss(run) { runs.add(run); return () => void runs.delete(run); } };
}

function pickFile({ accept, maxSizeBytes }: Parameters<WindowHost["uploads"]["pickFile"]>[0]): Promise<PickedFile[]> {
  return new Promise((resolve, reject) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept: accept.join(",") });
    input.addEventListener("cancel", () => resolve([]));
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return resolve([]);
      if (file.size > maxSizeBytes) return reject(new Error(`That picture is too large. The limit is ${Math.round(maxSizeBytes / 1e6)} MB.`));
      file.arrayBuffer().then((b) => resolve([{ name: file.name, bytes: new Uint8Array(b) }]), reject);
    });
    input.click();
  });
}

const messageBox = () => document.querySelector<HTMLTextAreaElement>("#send_textarea");

export interface WindowHooks { /** A message from the other half. */ receive(msg: unknown): void; tell(event: "CHAT_SWITCHED" | "GENERATION_ENDED"): void }
export function createWindowHost(openChat: () => string | null, toBackend: (msg: unknown) => void): { host: WindowHost; hooks: WindowHooks } {
  const inbox = new Set<(msg: unknown) => void>(), listeners = new Map<string, Set<() => void>>();
  return {
    host: {
      ui: { createFloatWidget, showModal },
      composer: {
        getState: () => ({ mounted: !!messageBox(), text: messageBox()?.value ?? "" }),
        setText(text) { const box = messageBox(); if (box) { box.value = text; box.dispatchEvent(new Event("input", { bubbles: true })); } },
        focus: () => messageBox()?.focus(),
      },
      uploads: { pickFile },
      assets: { url: pictureUrl },
      sendToBackend: toBackend,
      onBackendMessage(run) { inbox.add(run); return () => void inbox.delete(run); },
      getActiveChat: () => ({ chatId: openChat() }),
      events: { on(event, run) { const all = listeners.get(event) ?? new Set(); listeners.set(event, all.add(run)); return () => void all.delete(run); } },
    },
    hooks: { receive: (msg) => { for (const run of inbox) run(msg); }, tell: (event) => { for (const run of listeners.get(event) ?? []) run(); } },
  };
}
