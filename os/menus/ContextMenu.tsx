"use client";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { MenuList, type MenuItem } from "./MenuList";

/** One context menu at a time, opened from anywhere with openContextMenu(). */
type State = { x: number; y: number; items: MenuItem[]; label: string; keyboard: boolean; returnFocus: HTMLElement | null } | null;
let state: State = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openContextMenu(x: number, y: number, items: MenuItem[], label = "Context menu", keyboard = false) {
  const active = document.activeElement;
  state = { x, y, items, label, keyboard, returnFocus: active instanceof HTMLElement ? active : null };
  emit();
}

export function closeContextMenu() {
  if (!state) return;
  state = null;
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function ContextMenuHost() {
  const menu = useSyncExternalStore(subscribe, () => state, () => null);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  // keep the menu inside the viewport
  useLayoutEffect(() => {
    if (!menu || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = Math.min(menu.x, window.innerWidth - r.width - 4);
    const y = menu.y + r.height > window.innerHeight - 4 ? Math.max(4, menu.y - r.height) : menu.y;
    setPos({ x: Math.max(4, x), y });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeContextMenu();
    };
    const close = () => closeContextMenu();
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [menu]);

  if (!menu) return null;
  return (
    <div
      ref={ref}
      className="fixed z-[1000]"
      style={{ left: pos?.x ?? menu.x, top: pos?.y ?? menu.y, visibility: pos ? "visible" : "hidden" }}
      onContextMenu={(e) => e.preventDefault()}
      data-testid="context-menu"
    >
      <MenuList
        items={menu.items}
        label={menu.label}
        autoFocus={menu.keyboard ? "first" : "menu"}
        onClose={(reason) => {
          const back = menu.returnFocus;
          closeContextMenu();
          if (reason === "escape") back?.focus();
        }}
      />
    </div>
  );
}
