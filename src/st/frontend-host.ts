import type { SpindleFrontendContext } from "lumiverse-spindle-types";
import type { Point, Size } from "./host";
import type { Portraits } from "./portraits";

/**
 * The window in SillyTavern. It and the box about settings stand in shadow roots, so neither SillyTavern's styles nor a theme's reach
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

function createFloatWidget({ width, height, initialPosition, tooltip }: Size & { initialPosition: Point; tooltip?: string }) {
  const { holder, root } = box("shinobi-chronicle", `${HANDLE}{touch-action:none;-webkit-user-select:none;user-select:none}`);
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
    setSize(w: number, h: number) { size = { width: w, height: h }; place(); },
    getPosition: () => ({ ...at }),
    moveTo(x: number, y: number) { at = { x, y }; place(); },
    setVisible(on: boolean) { holder.style.display = on ? "" : "none"; },
    onDragEnd(run: (at: Point) => void) { ends.add(run); return () => void ends.delete(run); },
    destroy() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      holder.remove();
    },
  };
}

const messageBox = () => document.querySelector<HTMLTextAreaElement>("#send_textarea");

export interface WindowHooks { /** A message from the other half. */ receive(msg: unknown): void; tell(event: "CHAT_SWITCHED" | "GENERATION_ENDED"): void }
/** `card` is the open chat's card by name, as Lumiverse would give it. */
export function createWindowHost(openChat: () => string | null, card: () => { id: string; name: string } | null, portraits: Portraits, toBackend: (msg: unknown) => void): { host: SpindleFrontendContext; hooks: WindowHooks } {
  const inbox = new Set<(msg: unknown) => void>(), listeners = new Map<string, Set<() => void>>();
  const calls = {
    ui: { createFloatWidget },
    composer: {
      getState: () => ({ mounted: !!messageBox(), text: messageBox()?.value ?? "" }),
      setText(text: string) { const box = messageBox(); if (box) { box.value = text; box.dispatchEvent(new Event("input", { bubbles: true })); } },
      focus: () => messageBox()?.focus(),
    },
    assets: { url: portraits.url },
    characters: { get: async () => card() },
    // index.js keeps the block out of sight, in every chat.
    messages: { registerTagInterceptor: () => () => {} },
    sendToBackend: toBackend,
    onBackendMessage(run: (msg: unknown) => void) { inbox.add(run); return () => void inbox.delete(run); },
    getActiveChat: () => ({ chatId: openChat(), characterId: card()?.id ?? null }),
    events: { on(event: string, run: () => void) { const all = listeners.get(event) ?? new Set(); listeners.set(event, all.add(run)); return () => void all.delete(run); } },
  };
  return {
    host: calls as unknown as SpindleFrontendContext,
    hooks: { receive: (msg) => { for (const run of inbox) run(msg); }, tell: (event) => { for (const run of listeners.get(event) ?? []) run(); } },
  };
}
