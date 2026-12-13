"use client";
import { useEffect } from "react";
import { useWM } from "../store";
import { Window } from "./Window";

/**
 * Renders every window (stacking order comes from the store, not DOM order, so windows
 * never remount when focus changes) and moves keyboard focus to the focused window
 * when it changes: on open, cycle, restore, and after a close.
 */
export function WindowLayer() {
  const ids = useWM((s) => s.order);
  const focusedId = useWM((s) => s.focusedId);
  // stable DOM order: sort ids by creation number so a focus change never reorders (and remounts) nodes
  const stable = [...ids].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));

  useEffect(() => {
    const active = document.activeElement;
    if (focusedId) {
      const el = document.querySelector<HTMLElement>(`[data-window-id="${focusedId}"]`);
      if (el && !el.contains(active)) el.focus({ preventScroll: true });
    } else if (!active || active === document.body || active.closest("[data-minimized='true']")) {
      document.querySelector<HTMLElement>("[data-desktop]")?.focus({ preventScroll: true });
    }
  }, [focusedId]);

  return (
    <div className="pointer-events-none absolute inset-0 *:pointer-events-auto" data-testid="window-layer">
      {stable.map((id) => (
        <Window key={id} id={id} />
      ))}
    </div>
  );
}
