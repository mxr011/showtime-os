"use client";
/**
 * OS commands shared by the menu bar, keyboard shortcuts, dock, desktop and context menus,
 * so every entry point behaves identically.
 */
import { getApp, openSpec } from "./registry";
import { sys, wm } from "./store";
import { topVisible } from "./store/windows";

const focused = () => wm.getState().focusedId;

export const commands = {
  launch(appId: string) {
    const app = getApp(appId);
    if (app) wm.dispatch({ type: "open", spec: openSpec(app) });
  },
  newWindow(appId: string) {
    const app = getApp(appId);
    if (app) wm.dispatch({ type: "open", spec: { ...openSpec(app), singleInstance: false } });
  },
  /** dock click: open, minimise or bring forward */
  activate(appId: string) {
    const app = getApp(appId);
    if (app) wm.dispatch({ type: "activateApp", spec: openSpec(app) });
  },
  quit(appId: string) {
    const s = wm.getState();
    s.order.filter((id) => s.windows[id].appId === appId).forEach((id) => wm.dispatch({ type: "close", id }));
  },
  /** close with a short fade (skipped under reduced motion); the store updates when it ends */
  closeWindow(id = focused()) {
    if (!id) return;
    const el = document.querySelector<HTMLElement>(`.os-window[data-window-id="${id}"]`);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!el || still || el.dataset.closing) return wm.dispatch({ type: "close", id });
    el.dataset.closing = "true";
    el.style.pointerEvents = "none";
    const anim = el.animate([{ opacity: 1, scale: "1" }, { opacity: 0, scale: "0.97" }], { duration: 130, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" });
    anim.finished.then(() => wm.dispatch({ type: "close", id }), () => wm.dispatch({ type: "close", id }));
  },
  minimizeWindow(id = focused()) {
    if (id) wm.dispatch({ type: "minimize", id });
  },
  toggleMaximize(id = focused()) {
    if (id) wm.dispatch({ type: "toggleMaximize", id });
  },
  focusWindow(id: string) {
    wm.dispatch({ type: "focus", id });
  },
  cycle(dir: 1 | -1) {
    wm.dispatch({ type: "cycle", dir });
  },
  showDesktop() {
    wm.dispatch({ type: "minimizeAll" });
  },
  restart() {
    wm.dispatch({ type: "closeAll" });
    sys.dispatch({ type: "restart" });
  },
  setWallpaper(id: string) {
    sys.dispatch({ type: "setPrefs", prefs: { wallpaper: id } });
  },
  /** focus the top visible window after one closes or minimises */
  topWindow: () => topVisible(wm.getState()),
};

export const SHORTCUTS = [
  { keys: "Alt + `", label: "Next window" },
  { keys: "Alt + Shift + `", label: "Previous window" },
  { keys: "Alt + W", label: "Close window" },
  { keys: "Alt + M", label: "Minimise window" },
  { keys: "Alt + ↑", label: "Maximise or restore" },
  { keys: "Alt + D", label: "Show desktop" },
  { keys: "Alt + S  or  /", label: "Search" },
  { keys: "Alt + X", label: "Start menu" },
  { keys: "Arrows on a title bar", label: "Move window (Shift: resize)" },
  { keys: "Esc", label: "Close menus" },
];
