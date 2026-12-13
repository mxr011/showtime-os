"use client";
import { useEffect, useRef, useState } from "react";
import { MenuList, type MenuItem } from "../menus/MenuList";
import { sys, useSystem, useWM } from "../store";
import { getApp } from "../registry";
import { commands, SHORTCUTS } from "../commands";
import { IDENTITIES, IDENTITY_IDS } from "../identity";
import { notify } from "../api";
import { Mark } from "@/ui/Mark";
import { Clock } from "./Clock";
import { toggleSearch } from "../search/searchState";

export const SYSTEM_BAR_H = 28;

type MenuDef = { id: string; label: React.ReactNode; title: string; items: () => MenuItem[] };

/**
 * The system bar: system menu, the focused app's menus, and the status area.
 * Menus open on click; while one is open, hovering another title switches to it,
 * and Left/Right move between them from the keyboard.
 */
export function SystemBar() {
  const identity = useSystem((s) => s.prefs.identity);
  const focusedId = useWM((s) => s.focusedId);
  const focusedWin = useWM((s) => (s.focusedId ? s.windows[s.focusedId] : null));
  const order = useWM((s) => s.order);
  const windows = useWM((s) => s.windows);
  const app = focusedWin ? getApp(focusedWin.appId) : null;
  const [open, setOpen] = useState<{ id: string; keyboard: boolean } | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const idn = IDENTITIES[identity];

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !barRef.current?.contains(e.target as Node) && setOpen(null);
    window.addEventListener("pointerdown", outside, true);
    return () => window.removeEventListener("pointerdown", outside, true);
  }, [open]);

  const menus: MenuDef[] = [
    {
      id: "system",
      title: `${idn.name} menu`,
      label: <Mark identity={identity} size={14} />,
      items: () => [
        { label: "About This Computer", onSelect: () => commands.launch("about") },
        { label: "Settings…", onSelect: () => commands.launch("settings") },
        { label: "Files", onSelect: () => commands.launch("explorer") },
        { label: "Terminal", onSelect: () => commands.launch("terminal") },
        { label: "Search…", shortcut: "Alt S", onSelect: () => toggleSearch() },
        { kind: "separator" },
        { kind: "label", label: "Identity (under review)" },
        ...IDENTITY_IDS.map((id) => ({
          label: `${IDENTITIES[id].name}: ${IDENTITIES[id].tagline}`,
          checked: identity === id,
          testId: `identity-${id}`,
          onSelect: () => sys.dispatch({ type: "setPrefs", prefs: { identity: id } }),
        })),
        { kind: "separator" },
        { label: "Restart…", onSelect: commands.restart, testId: "restart" },
      ],
    },
    {
      id: "app",
      title: app?.name ?? idn.name,
      label: <span className="font-semibold">{app?.name ?? idn.name}</span>,
      items: () => [
        { label: `About ${app?.name ?? idn.name}`, onSelect: () => (app ? notify({ title: app.name, body: app.description, appId: app.id }) : commands.launch("about")) },
        ...(app ? [{ kind: "separator" as const }, { label: `Quit ${app.name}`, onSelect: () => commands.quit(app.id) }] : []),
      ],
    },
    {
      id: "file",
      title: "File",
      label: "File",
      items: () => [
        ...(app && !app.singleInstance ? [{ label: "New Window", onSelect: () => commands.newWindow(app.id) }] : []),
        { label: "Close Window", shortcut: "Alt W", disabled: !focusedId, onSelect: () => commands.closeWindow() },
      ],
    },
    {
      id: "window",
      title: "Window",
      label: "Window",
      items: () => [
        { label: "Minimise", shortcut: "Alt M", disabled: !focusedId, onSelect: () => commands.minimizeWindow() },
        { label: focusedWin?.maximized ? "Restore" : "Maximise", shortcut: "Alt ↑", disabled: !focusedId, onSelect: () => commands.toggleMaximize() },
        { label: "Next Window", shortcut: "Alt `", disabled: order.length < 2, onSelect: () => commands.cycle(1) },
        { label: "Show Desktop", shortcut: "Alt D", onSelect: commands.showDesktop },
        ...(order.length ? [{ kind: "separator" as const }] : []),
        ...order.map((id) => ({
          label: windows[id].minimized ? `${windows[id].title} (minimised)` : windows[id].title,
          checked: id === focusedId,
          onSelect: () => commands.focusWindow(id),
        })),
      ],
    },
    {
      id: "help",
      title: "Help",
      label: "Help",
      items: () => [{ kind: "label", label: "Keyboard shortcuts" }, ...SHORTCUTS.map((s) => ({ label: s.label, shortcut: s.keys, onSelect: () => {} }))],
    },
  ];

  const navigate = (dir: -1 | 1) => {
    if (!open) return;
    const i = menus.findIndex((m) => m.id === open.id);
    setOpen({ id: menus[(i + dir + menus.length) % menus.length].id, keyboard: true });
  };

  const close = (reason: "select" | "escape") => {
    const id = open?.id;
    setOpen(null);
    if (reason === "escape" && id) barRef.current?.querySelector<HTMLElement>(`[data-menu="${id}"]`)?.focus();
  };

  return (
    <header
      ref={barRef}
      className="absolute inset-x-0 top-0 z-[900] flex items-center justify-between border-b border-black/60 bg-g1/92 px-2 text-ui text-fg backdrop-blur-sm"
      style={{ height: SYSTEM_BAR_H }}
      data-testid="system-bar"
    >
      <nav aria-label="Menu bar" className="flex h-full items-center" role="menubar">
        {menus.map((m) => (
          <div key={m.id} className="relative h-full">
            <button
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={open?.id === m.id}
              aria-label={m.title}
              data-menu={m.id}
              className={`flex h-full items-center rounded-control px-2.5 outline-none focus-visible:bg-g4 ${open?.id === m.id ? "bg-g5" : ""}`}
              onPointerDown={(e) => {
                e.preventDefault();
                setOpen((o) => (o?.id === m.id ? null : { id: m.id, keyboard: false }));
              }}
              onPointerEnter={() => open && open.id !== m.id && setOpen({ id: m.id, keyboard: false })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
                  e.preventDefault();
                  setOpen({ id: m.id, keyboard: true });
                }
              }}
            >
              {m.label}
            </button>
            {open?.id === m.id && (
              <div className="absolute top-full left-0 mt-px">
                <MenuList key={m.id} items={m.items()} label={m.title} autoFocus={open.keyboard ? "first" : "menu"} onClose={close} onNavigate={navigate} />
              </div>
            )}
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-3 pr-1">
        <span className="meta hidden text-faint sm:inline" title="Development build">
          {idn.version} · dev
        </span>
        <button type="button" onClick={toggleSearch} aria-label="Search (Alt+S)" title="Search (Alt+S)" className="grid size-6 place-items-center rounded-control text-muted hover:bg-g4 hover:text-fg" data-testid="search-button">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6" />
            <path d="m15 15 5 5" />
          </svg>
        </button>
        <Clock />
      </div>
    </header>
  );
}
