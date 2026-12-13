import type { ReactNode } from "react";

/**
 * A docked panel as in professional editing software: a tab strip (one active tab,
 * the others shown as available) over a content well. Purely presentational.
 */
export function Panel({
  tabs,
  active = 0,
  onTab,
  actions,
  className = "",
  bodyClassName = "",
  children,
  label,
}: {
  tabs: string[];
  active?: number;
  onTab?: (i: number) => void;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
  label?: string;
}) {
  return (
    <section className={`flex min-h-0 min-w-0 flex-col rounded-[3px] bg-g2 ${className}`} aria-label={label ?? tabs[active]}>
      <div className="flex h-7 shrink-0 items-center gap-0.5 border-b border-line pr-1.5 pl-1" role={onTab ? "tablist" : undefined}>
        {tabs.map((t, i) =>
          onTab ? (
            <button
              key={t}
              role="tab"
              aria-selected={i === active}
              onClick={() => onTab(i)}
              className={`h-6 rounded-control px-2 text-xs ${i === active ? "text-fg" : "text-faint hover:text-muted"}`}
            >
              {t}
            </button>
          ) : (
            <span key={t} className={`px-2 text-xs ${i === active ? "text-fg" : "text-faint"}`}>
              {t}
            </span>
          ),
        )}
        <span className="flex-1" />
        {actions}
      </div>
      <div className={`relative min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

/** Small square tool/transport button with an accessible name. */
export function ToolButton({
  label,
  onClick,
  pressed,
  children,
  className = "",
  disabled,
}: {
  label: string;
  onClick?: () => void;
  pressed?: boolean;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-7 place-items-center rounded-control text-muted hover:bg-g4 hover:text-fg disabled:opacity-40 aria-pressed:bg-g5 aria-pressed:text-fg ${className}`}
    >
      {children}
    </button>
  );
}

/** Non-affiliation line, required wherever an app simulates a real product. */
export function NotAffiliated({ product }: { product: string }) {
  return (
    <p className="truncate text-2xs text-faint">
      An interface simulation inspired by {product}. Not affiliated with or endorsed by Adobe.
    </p>
  );
}
