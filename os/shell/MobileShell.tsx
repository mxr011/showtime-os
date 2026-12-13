"use client";
import { useState } from "react";
import { useSystem, useWM, wm } from "../store";
import { desktopApps, getApp } from "../registry";
import { commands } from "../commands";
import { topVisible } from "../store/windows";
import { IDENTITIES } from "../identity";
import { AppHost } from "../window/AppHost";
import { Wallpaper, wallpaperOrDefault } from "../desktop/Wallpaper";
import { Notifications } from "../notifications/Notifications";
import { SearchOverlay } from "../search/SearchOverlay";
import { openSearch } from "../search/searchState";
import { AppIcon } from "@/ui/AppIcon";
import { Mark } from "@/ui/Mark";
import { Clock } from "../systembar/Clock";

/**
 * The phone version of the same OS (below 48rem). It shares the window store:
 * a "window" is a full-screen app sheet, Home minimises everything, and the
 * switcher lists open apps. Apps render with layout="compact".
 */
export function MobileShell() {
  const identity = useSystem((s) => s.prefs.identity);
  const wallpaper = useSystem((s) => s.prefs.wallpaper);
  const order = useWM((s) => s.order);
  const windows = useWM((s) => s.windows);
  const activeId = useWM((s) => topVisible(s));
  const [switcher, setSwitcher] = useState(false);
  const active = activeId ? windows[activeId] : null;
  const app = active ? getApp(active.appId) : null;

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden" data-shell="mobile">
      <Wallpaper identity={identity} id={wallpaperOrDefault(wallpaper)} />
      <header className="relative z-20 flex h-8 shrink-0 items-center justify-between px-4 text-xs">
        <span className="flex items-center gap-1.5">
          <Mark identity={identity} size={12} />
          <span className="font-semibold">{IDENTITIES[identity].name}</span>
        </span>
        <Clock />
      </header>

      <main className="relative z-10 min-h-0 flex-1" aria-label={app ? app.name : "Home"}>
        {/* home screen: always mounted underneath, so returning home is instant */}
        <ul className="grid grid-cols-4 content-start gap-x-2 gap-y-5 px-5 pt-6" aria-label="Apps" data-testid="home-grid" inert={!!active}>
          {desktopApps.map((a) => (
            <li key={a.id}>
              <button type="button" className="flex w-full flex-col items-center gap-1.5" onClick={() => commands.launch(a.id)} data-icon={a.id}>
                <AppIcon icon={a.icon} size={54} />
                <span className="line-clamp-1 text-2xs text-fg [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">{a.name}</span>
              </button>
            </li>
          ))}
        </ul>

        {/* app sheets: every open app stays mounted (state survives), only the active one shows */}
        {order.map((id) => {
          const w = windows[id];
          const isActive = id === activeId;
          return (
            <section
              key={id}
              role="dialog"
              aria-label={w.title}
              data-window-id={id}
              data-app={w.appId}
              data-state={w.minimized ? "minimized" : "normal"}
              inert={!isActive}
              className={`absolute inset-0 flex flex-col bg-g2 transition-[opacity,translate] duration-200 ${isActive ? "" : "pointer-events-none translate-y-6 opacity-0"}`}
            >
              <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line bg-g3 px-2">
                <button type="button" className="rounded-control px-2 py-1.5 text-sm text-accent" onClick={commands.showDesktop} data-testid="mobile-home">
                  Home
                </button>
                <h2 className="flex-1 truncate text-center text-sm font-semibold">{w.title}</h2>
                <button type="button" className="rounded-control px-2 py-1.5 text-sm text-muted" aria-label="Close app" onClick={() => commands.closeWindow(id)}>
                  Close
                </button>
              </div>
              <div className="relative min-h-0 flex-1">
                <AppHost key={w.docId ?? ""} appId={w.appId} windowId={id} docId={w.docId} layout="compact" />
              </div>
            </section>
          );
        })}
      </main>

      {/* bottom bar: home + app switcher. The mini player sits here from Phase 03. */}
      <nav aria-label="System" className="relative z-20 flex h-14 shrink-0 items-center justify-center gap-6 border-t border-line bg-g1/90 backdrop-blur-sm">
        <button type="button" className="rounded-control px-3 py-2 text-xs text-muted" onClick={commands.showDesktop}>
          Home
        </button>
        <button type="button" className="rounded-control px-3 py-2 text-xs text-muted" onClick={() => openSearch()} data-testid="mobile-search">
          Search
        </button>
        <button
          type="button"
          className="rounded-control px-3 py-2 text-xs text-muted disabled:text-faint"
          onClick={() => setSwitcher(true)}
          disabled={!order.length}
          data-testid="mobile-switcher"
        >
          Open apps{order.length ? ` (${order.length})` : ""}
        </button>
      </nav>

      {switcher && (
        <div role="dialog" aria-label="Open apps" className="fixed inset-0 z-50 flex flex-col bg-black/80 p-4 backdrop-blur-sm" onKeyDown={(e) => e.key === "Escape" && setSwitcher(false)}>
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-semibold">Open apps</h2>
            <button type="button" className="text-sm text-accent" onClick={() => setSwitcher(false)} autoFocus>
              Done
            </button>
          </div>
          <ul className="flex flex-col gap-2 overflow-auto">
            {[...order].reverse().map((id) => {
              const w = windows[id];
              const a = getApp(w.appId)!;
              return (
                <li key={id} className="flex items-center gap-3 rounded-window border border-line-strong bg-g3 p-3">
                  <button
                    type="button"
                    className="flex flex-1 items-center gap-3 text-left"
                    onClick={() => {
                      wm.dispatch({ type: "focus", id });
                      setSwitcher(false);
                    }}
                  >
                    <AppIcon icon={a.icon} size={36} />
                    <span className="text-sm">{w.title}</span>
                  </button>
                  <button type="button" className="px-2 text-xs text-muted" aria-label={`Close ${w.title}`} onClick={() => commands.closeWindow(id)}>
                    Close
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <Notifications />
      <SearchOverlay compact />
    </div>
  );
}
