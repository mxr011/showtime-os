"use client";
import { useEffect, useRef, useState } from "react";
import { featuredWork } from "@/lib/content/queries";
import { APPS } from "../registry";
import { commands } from "../commands";
import { openApp, useCatalog } from "../api";
import { openSearch } from "../search/searchState";
import { AppIcon } from "@/ui/AppIcon";
import { TASKBAR_H } from "./Taskbar";

/**
 * Start menu: a search field (hands off to system search), every installed app, a few
 * featured projects, and the owner plus power controls. Esc or a click outside closes it.
 */
export function StartMenu({ onClose }: { onClose: () => void }) {
  const catalog = useCatalog();
  const [q, setQ] = useState("");
  const [power, setPower] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const apps = APPS.filter((a) => a.desktop || a.dock || a.id === "settings").filter((a) => a.id !== "test-pattern");
  const featured = featuredWork(catalog).slice(0, 6);

  useEffect(() => {
    ref.current?.querySelector<HTMLInputElement>("input")?.focus();
    const outside = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!ref.current?.contains(t) && !t.closest("[data-start-toggle]")) onClose();
    };
    window.addEventListener("pointerdown", outside, true);
    return () => window.removeEventListener("pointerdown", outside, true);
  }, [onClose]);

  const launch = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Start"
      className="absolute left-2 z-[910] flex max-h-[calc(100%-5rem)] w-[min(38rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-window border border-line-strong bg-g2/97 shadow-(--shadow-window-focus) backdrop-blur-md motion-safe:animate-[start-in_160ms_var(--ease-out)]"
      style={{ bottom: TASKBAR_H + 8 }}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      data-testid="start-menu"
    >
      <div className="p-4 pb-2">
        <input
          value={q}
          onChange={(e) => {
            // typing hands over to system search, which owns results and keyboard selection
            const v = e.target.value;
            setQ(v);
            if (v.trim()) launch(() => openSearch(v));
          }}
          placeholder="Search apps, projects, music and documents"
          aria-label="Search"
          className="h-10 w-full rounded-full border border-line-strong bg-g1 px-4 text-sm text-fg outline-none placeholder:text-faint focus:border-accent/60"
          data-bare
          data-testid="start-search"
        />
      </div>

      <div className="min-h-0 overflow-y-auto px-4">
        <h2 className="meta px-1 pt-2 pb-2 text-2xs text-muted">Apps</h2>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-1">
          {apps.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => launch(() => commands.launch(a.id))} className="flex w-full flex-col items-center gap-1.5 rounded-control px-1 py-2.5 text-center hover:bg-fg/8" data-start-app={a.id}>
                <AppIcon icon={a.icon} size={36} />
                <span className="line-clamp-2 text-xs leading-tight text-fg">{a.name}</span>
              </button>
            </li>
          ))}
        </ul>

        {featured.length > 0 && (
          <>
            <h2 className="meta px-1 pt-4 pb-2 text-2xs text-muted">Featured work</h2>
            <ul className="grid grid-cols-2 gap-1 pb-3 max-sm:grid-cols-1">
              {featured.map((w) => (
                <li key={w.slug}>
                  <button type="button" onClick={() => launch(() => openApp(w.apps[0].app, { docId: w.slug }))} className="flex w-full items-center gap-3 rounded-control p-2 text-left hover:bg-fg/8">
                    {/* eslint-disable-next-line @next/next/no-img-element -- small thumbnail */}
                    <img src={w.thumbnail.src} alt="" width={64} height={40} loading="lazy" className="h-10 w-16 shrink-0 rounded-[3px] bg-g3 object-cover" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs text-fg">{w.title}</span>
                      <span className="block truncate text-2xs text-muted">{[w.client, w.year].filter(Boolean).join(" · ")}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="relative flex items-center justify-between border-t border-line bg-g1/70 px-4 py-2.5">
        <button type="button" onClick={() => launch(() => commands.launch("about"))} className="flex items-center gap-2.5 rounded-control px-2 py-1 hover:bg-fg/8">
          <span className="grid size-8 place-items-center rounded-full bg-g5 text-xs text-fg" aria-hidden="true">
            {catalog.profile.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}
          </span>
          <span className="text-xs text-fg">{catalog.profile.name}</span>
        </button>
        <span className="flex items-center gap-1">
          <button type="button" onClick={() => launch(() => commands.launch("settings"))} aria-label="Settings" title="Settings" className="grid size-9 place-items-center rounded-control text-muted hover:bg-fg/8 hover:text-fg">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8M4 12h3M11 12h9" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
              <circle cx="9" cy="12" r="2" />
            </svg>
          </button>
          <button type="button" onClick={() => setPower((p) => !p)} aria-label="Power" aria-expanded={power} title="Power" className="grid size-9 place-items-center rounded-control text-muted hover:bg-fg/8 hover:text-fg" data-testid="start-power">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M12 3v8M7.5 6.2a7 7 0 1 0 9 0" />
            </svg>
          </button>
        </span>
        {power && (
          <ul role="menu" className="absolute right-4 bottom-full mb-1 min-w-40 rounded-control border border-line-strong bg-g3 py-1 text-ui shadow-(--shadow-menu)">
            <li>
              <button type="button" role="menuitem" onClick={() => launch(commands.showDesktop)} className="w-full px-3 py-1.5 text-left hover:bg-select">
                Show desktop
              </button>
            </li>
            <li>
              <button type="button" role="menuitem" onClick={() => launch(commands.restart)} className="w-full px-3 py-1.5 text-left hover:bg-select" data-testid="restart">
                Restart
              </button>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
