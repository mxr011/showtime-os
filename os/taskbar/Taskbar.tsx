"use client";
import { useEffect, useState } from "react";
import { dockApps, DOCK_TRAILING, getApp } from "../registry";
import { sys, useSystem, useWM } from "../store";
import { commands } from "../commands";
import { openContextMenu } from "../menus/ContextMenu";
import { toggleSearch } from "../search/searchState";
import { AppIcon } from "@/ui/AppIcon";
import { Mark } from "@/ui/Mark";
import type { AppManifest } from "../types";
import { StartMenu } from "./StartMenu";

export const TASKBAR_H = 52;

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * Windows-style layout: one bar along the bottom with Start, search, pinned and running apps
 * (centred) and a tray (sound, clock, show desktop). Replaces the system bar and dock when
 * prefs.layout is "taskbar". Items keep data-dock so both layouts share tests and commands.
 */
export function Taskbar() {
  const order = useWM((s) => s.order);
  const windows = useWM((s) => s.windows);
  const focusedId = useWM((s) => s.focusedId);
  const identity = useSystem((s) => s.prefs.identity);
  const sound = useSystem((s) => s.prefs.sound);
  const [start, setStart] = useState(false);
  const running = new Set(order.map((id) => windows[id].appId));
  const focusedApp = focusedId && !windows[focusedId]?.minimized ? windows[focusedId]?.appId : null;
  const pinned = new Set(dockApps.map((a) => a.id).concat(DOCK_TRAILING));
  const extra = [...running].filter((id) => !pinned.has(id)).map(getApp).filter(Boolean) as AppManifest[];

  // the Windows key is taken by the host OS; Alt+Space-free choice: the Start menu also opens with Alt+X
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyX") {
        e.preventDefault();
        setStart((s) => !s);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const item = (app: AppManifest) => {
    const isRunning = running.has(app.id);
    const count = order.filter((id) => windows[id].appId === app.id).length;
    const active = focusedApp === app.id;
    return (
      <li key={app.id} className="relative">
        <button
          type="button"
          data-dock={app.id}
          data-active={active}
          aria-label={`${app.name}${isRunning ? ", open" : ""}`}
          title={app.name}
          className={`grid size-11 place-items-center rounded-control outline-none hover:bg-fg/8 focus-visible:outline-1 focus-visible:outline-accent ${active ? "bg-fg/10" : ""}`}
          onClick={() => commands.activate(app.id)}
          onContextMenu={(e) => {
            e.preventDefault();
            openContextMenu(
              e.clientX,
              e.clientY - 8,
              [
                { label: isRunning ? "Show" : "Open", onSelect: () => commands.launch(app.id) },
                ...(!app.singleInstance ? [{ label: "New Window", onSelect: () => commands.newWindow(app.id) }] : []),
                ...(isRunning ? [{ kind: "separator" as const }, { label: count > 1 ? `Close all windows (${count})` : "Close window", onSelect: () => commands.quit(app.id) }] : []),
              ],
              app.name,
            );
          }}
        >
          <AppIcon icon={app.icon} size={32} />
        </button>
        {isRunning && <span aria-hidden="true" className={`absolute bottom-0.5 left-1/2 h-[3px] -translate-x-1/2 rounded-full transition-[width] ${active ? "w-4 bg-accent" : "w-1.5 bg-fg/55"}`} />}
      </li>
    );
  };

  const now = useNow();

  return (
    <>
      {start && <StartMenu onClose={() => setStart(false)} />}
      <nav
        aria-label="Taskbar"
        className="absolute inset-x-0 bottom-0 z-[900] grid grid-cols-[1fr_auto_1fr] items-center border-t border-line-strong bg-g1/94 px-2 backdrop-blur-md"
        style={{ height: TASKBAR_H }}
        data-testid="dock"
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setStart((s) => !s)}
            aria-expanded={start}
            aria-haspopup="dialog"
            aria-label="Start"
            title="Start (Alt+X)"
            className={`grid size-11 place-items-center rounded-control text-fg outline-none hover:bg-fg/8 focus-visible:outline-1 focus-visible:outline-accent ${start ? "bg-fg/10" : ""}`}
            data-testid="start-button"
            data-start-toggle
          >
            <Mark identity={identity} size={24} />
          </button>
          <button
            type="button"
            onClick={() => toggleSearch()}
            className="flex h-9 w-56 items-center gap-2 rounded-full border border-line-strong bg-g3/80 px-3 text-left text-xs text-muted hover:bg-g4 max-lg:w-9 max-lg:justify-center max-lg:px-0"
            aria-label="Search (Alt+S)"
            data-testid="search-button"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6" />
              <path d="m15 15 5 5" />
            </svg>
            <span className="max-lg:hidden">Search</span>
          </button>
        </div>

        <ul className="flex items-center gap-0.5">
          {dockApps.map(item)}
          {extra.map(item)}
          {item(getApp(DOCK_TRAILING)!)}
        </ul>

        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => sys.dispatch({ type: "setPrefs", prefs: { sound: !sound } })}
            aria-label={sound ? "System sounds on" : "System sounds off"}
            aria-pressed={sound}
            title={sound ? "System sounds on" : "System sounds off"}
            className="grid size-9 place-items-center rounded-control text-muted hover:bg-fg/8 hover:text-fg"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
              {sound ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="m16 9.5 5 5M21 9.5l-5 5" />}
            </svg>
          </button>
          <time dateTime={now.toISOString()} className="tabular flex flex-col items-end px-2 text-xs leading-tight text-fg" data-testid="clock">
            <span>{time.format(now)}</span>
            <span className="text-muted">{date.format(now)}</span>
          </time>
          <button type="button" onClick={commands.showDesktop} aria-label="Show desktop (Alt+D)" title="Show desktop (Alt+D)" className="ml-1 h-9 w-1.5 rounded-sm border-l border-line-strong hover:bg-fg/15" />
        </div>
      </nav>
    </>
  );
}

/** Minute-aligned clock (no per-second timer). */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    const align = setTimeout(() => {
      setNow(new Date());
      interval = setInterval(() => setNow(new Date()), 60_000);
    }, 60_000 - (Date.now() % 60_000));
    return () => {
      clearTimeout(align);
      clearInterval(interval);
    };
  }, []);
  return now;
}
