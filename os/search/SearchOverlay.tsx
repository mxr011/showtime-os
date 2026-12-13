"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { search, type SearchItem, type SearchKind } from "@/lib/content/search";
import { openApp, useSearchIndex } from "../api";
import { getApp } from "../registry";
import { AppIcon } from "@/ui/AppIcon";
import { closeSearch, useSearchState } from "./searchState";

const LABEL: Record<SearchKind, string> = { app: "Applications", work: "Projects", track: "Music", document: "Documents", folder: "Folders" };

/**
 * System search (Alt+S, /, or the magnifier in the system bar): one field over apps, folders
 * and every record. Arrow keys move, Enter opens, Esc closes. Opening routes to the app that owns the item.
 */
export function SearchOverlay({ compact = false }: { compact?: boolean }) {
  const { open, query: initial, seq } = useSearchState();
  if (!open) return null;
  return <Panel key={seq} initial={initial} compact={compact} />;
}

function Panel({ initial, compact }: { initial: string; compact: boolean }) {
  const index = useSearchIndex();
  const [q, setQ] = useState(initial);
  const [sel, setSel] = useState(0);
  const results = useMemo(() => search(index, q, 30), [index, q]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const el = inputRef.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const choose = (r: SearchItem | undefined) => {
    if (!r) return;
    closeSearch();
    openApp(r.open.appId, { docId: r.open.docId });
  };

  // group while keeping the ranked order inside each group; the flat index drives keyboard selection
  const groups: { kind: SearchKind; items: { item: SearchItem; i: number }[] }[] = [];
  results.forEach((item, i) => {
    const g = groups.find((x) => x.kind === item.kind) ?? (groups.push({ kind: item.kind, items: [] }), groups[groups.length - 1]);
    g.items.push({ item, i });
  });
  const flat = groups.flatMap((g) => g.items);
  const current = flat[sel]?.item;

  return (
    <div
      className="fixed inset-0 z-[950] flex items-start justify-center bg-black/40 px-3 pt-[12vh] max-md:pt-10"
      onPointerDown={(e) => e.target === e.currentTarget && closeSearch()}
      data-testid="search-overlay"
    >
      <div role="dialog" aria-label="Search" className={`flex max-h-[70vh] w-full flex-col overflow-hidden rounded-window border border-line-strong bg-g2 shadow-[0_24px_60px_rgb(0_0_0/0.55),0_2px_8px_rgb(0_0_0/0.4)] ${compact ? "" : "max-w-xl"}`}>
        <label className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-4">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-muted" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6" />
            <path d="m15 15 5 5" />
          </svg>
          <span className="sr-only">Search the computer</span>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                closeSearch();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(s + 1, flat.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(s - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(current);
              }
            }}
            placeholder="Search apps, projects, music and documents"
            className="h-full flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-faint focus-visible:outline-none"
            role="combobox"
            aria-expanded={flat.length > 0}
            aria-controls="search-results"
            aria-activedescendant={current ? `sr-${current.id}` : undefined}
            data-testid="search-input"
            data-bare
            spellCheck={false}
            autoComplete="off"
          />
          <kbd className="meta text-2xs text-faint max-md:hidden">Esc</kbd>
        </label>
        {q.trim() && (
          <ul ref={listRef} id="search-results" role="listbox" aria-label="Results" className="min-h-0 overflow-y-auto py-1" data-testid="search-results">
            {!flat.length && <li className="px-4 py-6 text-center text-xs text-muted">Nothing matches “{q.trim()}”.</li>}
            {groups.map((g) => (
              <li key={g.kind} role="presentation">
                <p className="meta px-4 pb-1 pt-2 text-2xs text-faint">{LABEL[g.kind]}</p>
                <ul role="presentation">
                  {g.items.map(({ item }) => {
                    const fi = flat.findIndex((f) => f.item === item);
                    const app = getApp(item.open.appId);
                    return (
                      <li
                        key={item.id}
                        id={`sr-${item.id}`}
                        role="option"
                        aria-selected={fi === sel}
                        data-index={fi}
                        data-result={item.id}
                        className={`mx-1 flex cursor-default items-center gap-3 rounded-control px-3 py-1.5 ${fi === sel ? "bg-select" : ""}`}
                        onPointerMove={() => fi !== sel && setSel(fi)}
                        onClick={() => choose(item)}
                      >
                        {app && <AppIcon icon={app.icon} size={22} />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs text-fg">{item.title}</span>
                          <span className="block truncate text-2xs text-muted">{item.subtitle}</span>
                        </span>
                        {fi === sel && <span className="meta text-2xs text-faint max-md:hidden">Open in {app?.name}</span>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
