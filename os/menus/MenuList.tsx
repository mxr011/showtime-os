"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

export type MenuItem =
  | { kind?: "item"; label: string; shortcut?: string; onSelect: () => void; disabled?: boolean; checked?: boolean; testId?: string }
  | { kind: "separator" }
  | { kind: "label"; label: string };

const isAction = (m: MenuItem): m is Extract<MenuItem, { label: string; onSelect: () => void }> =>
  (m.kind === undefined || m.kind === "item") && !("disabled" in m && m.disabled);

/**
 * A keyboard-navigable menu (role="menu"), shared by the menu bar, context menus and the dock.
 * Up/Down/Home/End move, Enter/Space select, Escape closes, Left/Right are handed to the menu bar.
 */
export function MenuList({
  items,
  onClose,
  onNavigate,
  label,
  autoFocus = "menu",
  className = "",
}: {
  items: MenuItem[];
  onClose: (reason: "select" | "escape") => void;
  onNavigate?: (dir: -1 | 1) => void;
  label: string;
  /** "first" highlights the first item (keyboard open); "menu" focuses the menu only (pointer open) */
  autoFocus?: "first" | "menu";
  className?: string;
}) {
  const actionable = items.map((m, i) => (isAction(m) ? i : -1)).filter((i) => i >= 0);
  const [active, setActive] = useState(autoFocus === "first" ? (actionable[0] ?? -1) : -1);
  const ref = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (active >= 0) itemRefs.current[active]?.focus();
    else ref.current?.focus();
  }, [active]);

  const move = (dir: 1 | -1) => {
    if (!actionable.length) return;
    const pos = actionable.indexOf(active);
    const next = pos < 0 ? (dir === 1 ? 0 : actionable.length - 1) : (pos + dir + actionable.length) % actionable.length;
    setActive(actionable[next]);
  };

  const select = (m: MenuItem) => {
    if (!isAction(m)) return;
    onClose("select");
    m.onSelect();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Home: () => setActive(actionable[0] ?? -1),
      End: () => setActive(actionable[actionable.length - 1] ?? -1),
      Escape: () => onClose("escape"),
      ArrowLeft: () => onNavigate?.(-1),
      ArrowRight: () => onNavigate?.(1),
      Tab: () => onClose("escape"),
    };
    const fn = keys[e.key];
    if (fn) {
      e.preventDefault();
      e.stopPropagation();
      fn();
    }
  };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={`min-w-52 rounded-control border border-line-strong bg-g3/98 py-1 text-ui shadow-(--shadow-menu) outline-none motion-safe:animate-[menu-in_120ms_var(--ease-out)] ${className}`}
    >
      {items.map((m, i) => {
        if (m.kind === "separator") return <div key={i} role="separator" className="my-1 h-px bg-line" />;
        if (m.kind === "label") return <div key={i} className="meta px-3 pt-1.5 pb-1 text-faint">{m.label}</div>;
        const checkable = m.checked !== undefined;
        return (
          <button
            key={i}
            ref={(el) => { itemRefs.current[i] = el; }}
            type="button"
            role={checkable ? "menuitemcheckbox" : "menuitem"}
            aria-checked={checkable ? m.checked : undefined}
            aria-disabled={m.disabled || undefined}
            data-testid={m.testId}
            tabIndex={-1}
            onPointerEnter={() => !m.disabled && setActive(i)}
            onClick={() => select(m)}
            className={`flex w-full items-center gap-2 px-3 py-[3px] text-left outline-none ${
              m.disabled ? "text-faint" : active === i ? "bg-accent text-accent-fg" : "text-fg"
            }`}
          >
            <span className="w-3 shrink-0 text-center">{m.checked ? "✓" : ""}</span>
            <span className="flex-1 whitespace-nowrap">{m.label}</span>
            {m.shortcut && <span className={`ml-6 font-mono text-2xs ${active === i ? "" : "text-faint"}`}>{m.shortcut}</span>}
          </button>
        );
      })}
    </div>
  );
}
