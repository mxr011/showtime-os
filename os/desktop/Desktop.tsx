"use client";
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { desktopApps } from "../registry";
import { commands } from "../commands";
import { openContextMenu } from "../menus/ContextMenu";
import { useSystem } from "../store";
import { AppIcon } from "@/ui/AppIcon";
import { WALLPAPERS } from "./Wallpaper";

const ROW = 108; // icon cell height, used for left/right keyboard movement

/**
 * Desktop icons: single click selects, double click (or Enter) opens, a single tap opens on touch,
 * arrow keys move the selection, right click opens a context menu.
 */
export function Desktop() {
  const [selected, setSelected] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const wallpaper = useSystem((s) => s.prefs.wallpaper);

  const focusIcon = (id: string) => {
    setSelected(id);
    gridRef.current?.querySelector<HTMLElement>(`[data-icon="${id}"]`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const i = desktopApps.findIndex((a) => a.id === selected);
    const rows = Math.max(1, Math.floor((gridRef.current?.clientHeight ?? ROW) / ROW));
    const step: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rows, ArrowLeft: -rows };
    if (e.key in step) {
      e.preventDefault();
      const next = Math.min(desktopApps.length - 1, Math.max(0, (i < 0 ? 0 : i + step[e.key])));
      focusIcon(desktopApps[next].id);
    } else if (e.key === "Enter" && selected) {
      e.preventDefault();
      commands.launch(selected);
    } else if (e.key === "Escape") {
      setSelected(null);
    }
  };

  const desktopMenu = (x: number, y: number, keyboard = false) =>
    openContextMenu(
      x,
      y,
      [
        { kind: "label", label: "Wallpaper" },
        ...WALLPAPERS.map((w) => ({
          label: w.name,
          checked: (wallpaper || "signature") === w.id,
          onSelect: () => commands.setWallpaper(w.id),
          testId: `wallpaper-${w.id}`,
        })),
        { kind: "separator" },
        { label: "Show Desktop", shortcut: "Alt D", onSelect: commands.showDesktop },
        { label: "About This Computer", onSelect: () => commands.launch("about") },
      ],
      "Desktop",
      keyboard,
    );

  const iconMenu = (id: string, x: number, y: number) =>
    openContextMenu(x, y, [{ label: "Open", onSelect: () => commands.launch(id) }], "Icon");

  return (
    <div
      data-desktop
      tabIndex={-1}
      className="absolute inset-0 outline-none"
      onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}
      onContextMenu={(e: MouseEvent) => {
        if (e.target !== e.currentTarget && e.target !== gridRef.current) return;
        e.preventDefault();
        setSelected(null);
        desktopMenu(e.clientX, e.clientY);
      }}
      onKeyDown={(e) => {
        if ((e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) && e.target === e.currentTarget) {
          e.preventDefault();
          desktopMenu(40, 60, true);
        }
      }}
    >
      <div
        ref={gridRef}
        role="listbox"
        aria-label="Desktop"
        aria-orientation="vertical"
        onKeyDown={onKeyDown}
        className="grid h-full w-fit grid-flow-col content-start gap-x-1 p-3"
        style={{ gridTemplateRows: `repeat(auto-fill, ${ROW}px)` }}
        data-testid="desktop-icons"
      >
        {desktopApps.map((app, n) => {
          const isSel = selected === app.id;
          return (
            <div
              key={app.id}
              role="option"
              aria-selected={isSel}
              data-icon={app.id}
              tabIndex={isSel || (!selected && n === 0) ? 0 : -1}
              className="group flex w-21 cursor-default flex-col items-center gap-1.5 rounded-control px-1 pt-2 pb-1 outline-none focus-visible:outline-1 focus-visible:outline-accent"
              onPointerDown={(e: PointerEvent) => {
                setSelected(app.id);
                if (e.pointerType === "touch") commands.launch(app.id);
              }}
              onDoubleClick={() => commands.launch(app.id)}
              onFocus={() => setSelected(app.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSelected(app.id);
                iconMenu(app.id, e.clientX, e.clientY);
              }}
            >
              <span className={`rounded-control p-1 ${isSel ? "bg-select" : ""}`}>
                <AppIcon icon={app.icon} size={52} />
              </span>
              <span
                className={`line-clamp-2 max-w-full rounded-input px-1 text-center text-xs leading-tight [text-shadow:0_1px_2px_rgb(0_0_0/0.8)] ${
                  isSel ? "bg-accent text-accent-fg [text-shadow:none]" : "text-fg"
                }`}
              >
                {app.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
