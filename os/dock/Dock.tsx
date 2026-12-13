"use client";
import { dockApps, DOCK_TRAILING, getApp } from "../registry";
import { useWM } from "../store";
import { commands } from "../commands";
import { openContextMenu } from "../menus/ContextMenu";
import { AppIcon } from "@/ui/AppIcon";
import type { AppManifest } from "../types";

export const DOCK_H = 84;

/**
 * Dock and taskbar in one: pinned apps, then any running app that is not pinned,
 * then the Recycle Bin. Click opens, brings forward or minimises (activateApp).
 * A dot marks running apps; the accent marks the focused one.
 */
export function Dock() {
  const order = useWM((s) => s.order);
  const windows = useWM((s) => s.windows);
  const focusedId = useWM((s) => s.focusedId);
  const running = new Set(order.map((id) => windows[id].appId));
  const focusedApp = focusedId ? windows[focusedId]?.appId : null;
  const pinned = new Set(dockApps.map((a) => a.id).concat(DOCK_TRAILING));
  const extra = [...running].filter((id) => !pinned.has(id)).map(getApp).filter(Boolean) as AppManifest[];
  const trailing = getApp(DOCK_TRAILING)!;

  const item = (app: AppManifest) => {
    const isRunning = running.has(app.id);
    const count = order.filter((id) => windows[id].appId === app.id).length;
    const allMin = isRunning && order.every((id) => windows[id].appId !== app.id || windows[id].minimized);
    return (
      <li key={app.id} className="relative">
        <button
          type="button"
          data-dock={app.id}
          data-active={focusedApp === app.id}
          aria-label={`${app.name}${isRunning ? `, open${allMin ? ", minimised" : ""}` : ""}`}
          className="group relative grid place-items-center rounded-control p-1 outline-none transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-1 focus-visible:outline-accent"
          onClick={() => commands.activate(app.id)}
          onContextMenu={(e) => {
            e.preventDefault();
            openContextMenu(
              e.clientX,
              e.clientY - 8,
              [
                { label: isRunning ? "Show" : "Open", onSelect: () => commands.launch(app.id) },
                ...(!app.singleInstance ? [{ label: "New Window", onSelect: () => commands.newWindow(app.id) }] : []),
                ...(isRunning ? [{ kind: "separator" as const }, { label: count > 1 ? `Quit (${count} windows)` : "Quit", onSelect: () => commands.quit(app.id) }] : []),
              ],
              app.name,
            );
          }}
        >
          <AppIcon icon={app.icon} size={52} />
          <span
            role="tooltip"
            className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 rounded-control border border-line-strong bg-g3 px-2 py-0.5 text-xs whitespace-nowrap text-fg opacity-0 shadow-(--shadow-menu) transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            {app.name}
          </span>
        </button>
        {isRunning && (
          <span
            aria-hidden="true"
            className={`absolute -bottom-1 left-1/2 h-1 -translate-x-1/2 rounded-full ${focusedApp === app.id ? "w-3 bg-accent" : "w-1 bg-fg/60"}`}
          />
        )}
      </li>
    );
  };

  return (
    <nav aria-label="Dock" className="absolute inset-x-0 bottom-0 z-[800] flex justify-center pb-2" style={{ height: DOCK_H }} data-testid="dock">
      <ul className="flex items-end gap-1.5 rounded-window border border-line-strong bg-g2/88 px-2 pt-1.5 pb-2 shadow-(--shadow-window) backdrop-blur-sm">
        {dockApps.map(item)}
        {extra.map(item)}
        <li aria-hidden="true" className="mx-1 h-11 w-px self-center bg-line-strong" />
        {item(trailing)}
      </ul>
    </nav>
  );
}
