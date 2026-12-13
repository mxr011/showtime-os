"use client";
import { useEffect } from "react";
import { commands } from "./commands";
import { closeContextMenu } from "./menus/ContextMenu";
import { toggleSearch } from "./search/searchState";

/**
 * Global window shortcuts. Uses e.code (physical keys) so Alt/Option combinations work on
 * every layout and on macOS, where Option changes e.key. Browser-reserved combinations
 * (Ctrl+W, Alt+F4, Cmd+Tab) are deliberately avoided.
 */
export function useGlobalShortcuts(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeContextMenu();
      // "/" opens search when nothing is being typed into
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (e.key === "/" && !typing && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleSearch();
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const map: Record<string, () => void> = {
        Backquote: () => commands.cycle(e.shiftKey ? -1 : 1),
        KeyW: () => commands.closeWindow(),
        KeyM: () => commands.minimizeWindow(),
        ArrowUp: () => commands.toggleMaximize(),
        KeyD: () => commands.showDesktop(),
        KeyS: () => toggleSearch(),
      };
      const fn = map[e.code];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
